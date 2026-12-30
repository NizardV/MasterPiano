using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace MasterPiano.Api.Tests;

/// <summary>Remplace Vigil : publie une configuration et une clé, puis échange un code contre un jeton signé.</summary>
public sealed class FakeVigil : HttpMessageHandler
{
    public const string Authority = "https://vigil.test";
    public const string ClientId = "masterpiano-test";
    public const string ClientSecret = "secret-de-test";

    private readonly RsaSecurityKey _key = new(RSA.Create(2048)) { KeyId = "test" };

    public bool Down { get; set; }

    /// <summary>Clé étrangère à celle publiée, pour simuler un jeton falsifié.</summary>
    public bool ForgeSignature { get; set; }

    private readonly Dictionary<string, (string Subject, string Nonce, string Challenge)> _codes = [];

    /// <summary>Joue la page de Vigil : reçoit la demande de MasterPiano et donne l'adresse de retour.</summary>
    public string Approve(Uri authorizeUrl, string subject)
    {
        var query = QueryHelpers.ParseQuery(authorizeUrl.Query);
        var code = Guid.NewGuid().ToString("N");
        _codes[code] = (subject, query["nonce"]!, query["code_challenge"]!);
        return QueryHelpers.AddQueryString(
            query["redirect_uri"]!, new Dictionary<string, string?> { ["code"] = code, ["state"] = query["state"] });
    }

    protected override async Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request, CancellationToken cancellationToken)
    {
        if (Down) throw new HttpRequestException("Vigil arrêté");

        return request.RequestUri!.AbsolutePath switch
        {
            "/.well-known/openid-configuration" => Json(new
            {
                issuer = Authority,
                authorization_endpoint = $"{Authority}/authorize",
                token_endpoint = $"{Authority}/token",
                jwks_uri = $"{Authority}/jwks"
            }),
            "/jwks" => Json(new { keys = new[] { PublicKey() } }),
            "/token" => Exchange(QueryHelpers.ParseQuery(await request.Content!.ReadAsStringAsync(cancellationToken))),
            _ => new HttpResponseMessage(HttpStatusCode.NotFound)
        };
    }

    private object PublicKey()
    {
        var parameters = _key.Rsa.ExportParameters(false);
        return new
        {
            kty = "RSA", use = "sig", kid = _key.KeyId,
            n = Base64UrlEncoder.Encode(parameters.Modulus!), e = Base64UrlEncoder.Encode(parameters.Exponent!)
        };
    }

    private HttpResponseMessage Exchange(Dictionary<string, Microsoft.Extensions.Primitives.StringValues> form)
    {
        Assert.Equal(ClientId, form["client_id"]);
        Assert.Equal(ClientSecret, form["client_secret"]);
        Assert.True(_codes.Remove(form["code"]!, out var grant));
        Assert.Equal(grant.Challenge,
            Base64UrlEncoder.Encode(SHA256.HashData(Encoding.ASCII.GetBytes(form["code_verifier"]!))));

        var key = ForgeSignature ? new RsaSecurityKey(RSA.Create(2048)) { KeyId = _key.KeyId } : _key;
        var idToken = new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = Authority,
            Audience = ClientId,
            Expires = DateTime.UtcNow.AddMinutes(5),
            Claims = new Dictionary<string, object> { ["sub"] = grant.Subject, ["nonce"] = grant.Nonce },
            SigningCredentials = new SigningCredentials(key, SecurityAlgorithms.RsaSha256)
        });
        return Json(new { access_token = "acces", token_type = "Bearer", expires_in = 300, id_token = idToken });
    }

    private static HttpResponseMessage Json(object body) => new() { Content = JsonContent.Create(body) };
}
