using MasterPiano.Api.Data;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;

namespace MasterPiano.Api.Auth;

/// <summary>
/// Connexion par Vigil (OpenID Connect), réservée au propriétaire du site. Son compte Vigil doit d'abord être relié
/// depuis une session ouverte avec l'adresse de Vigil:OwnerEmail : rien n'est créé ni relié automatiquement.
/// </summary>
public static class VigilSignIn
{
    public const string Scheme = "Vigil";
    private const string ExternalScheme = "VigilResult";
    private const string Path = "/api/auth/vigil";
    private const string PurposeKey = "purpose";
    private const string LoginPurpose = "login";

    private static string LinkPurpose(Guid userId) => $"link:{userId}";

    private static bool IsConfigured(IConfiguration configuration) =>
        configuration["Vigil:ClientId"] is { Length: > 0 } && configuration["Vigil:ClientSecret"] is { Length: > 0 };

    public static bool CanLink(User user, IConfiguration configuration) =>
        IsConfigured(configuration) && user.Email == configuration["Vigil:OwnerEmail"]?.Trim().ToLowerInvariant();

    public static void AddVigil(
        this AuthenticationBuilder authentication, IConfiguration configuration, IHostEnvironment environment)
    {
        if (!IsConfigured(configuration)) return;

        authentication.AddCookie(ExternalScheme, options =>
        {
            options.Cookie.Name = "masterpiano.vigil";
            options.Cookie.Path = Path;
            options.Cookie.HttpOnly = true;
            options.Cookie.SameSite = SameSiteMode.Lax;
            options.Cookie.SecurePolicy = environment.IsDevelopment()
                ? CookieSecurePolicy.SameAsRequest
                : CookieSecurePolicy.Always;
            options.ExpireTimeSpan = TimeSpan.FromMinutes(5);
        });
        authentication.AddOpenIdConnect(Scheme, options =>
        {
            options.SignInScheme = ExternalScheme;
            options.Authority = configuration["Vigil:Authority"];
            options.RequireHttpsMetadata = !environment.IsDevelopment();
            options.ClientId = configuration["Vigil:ClientId"];
            options.ClientSecret = configuration["Vigil:ClientSecret"];
            options.ResponseType = OpenIdConnectResponseType.Code;
            options.ResponseMode = OpenIdConnectResponseMode.Query;
            options.UsePkce = true;
            options.CallbackPath = Path + "/callback";
            // Seul l'identifiant du compte sert ici.
            options.Scope.Clear();
            options.Scope.Add("openid");
            options.MapInboundClaims = false;
            options.Events.OnRemoteFailure = context =>
            {
                Logger(context.HttpContext).LogWarning(context.Failure, "Connexion Vigil refusée");
                context.HandleResponse();
                context.Response.Redirect(Result("failed"));
                return Task.CompletedTask;
            };
        });
    }

    public static void MapVigil(this IEndpointRouteBuilder routes)
    {
        if (!IsConfigured(routes.ServiceProvider.GetRequiredService<IConfiguration>())) return;
        var group = routes.MapGroup(Path).RequireRateLimiting(AuthSetup.AttemptPolicy);

        group.MapGet("/login", Task<IResult> (HttpContext context, CancellationToken _) =>
            ChallengeAsync(context, "/login/done", LoginPurpose));
        group.MapGet("/login/done", LoginDoneAsync);
        group.MapGet("/link", async Task<IResult> (HttpContext context, AppDbContext db, IConfiguration configuration) =>
        {
            var user = await db.Users.FindAsync(context.User.UserId());
            return user is not null && CanLink(user, configuration)
                ? await ChallengeAsync(context, "/link/done", LinkPurpose(user.Id))
                : TypedResults.NotFound();
        }).RequireAuthorization();
        group.MapGet("/link/done", LinkDoneAsync).RequireAuthorization();
    }

    private static string Result(string code) => $"/?vigil={code}";

    private static ILogger Logger(HttpContext context) =>
        context.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger(typeof(VigilSignIn));

    private static async Task<IResult> ChallengeAsync(HttpContext context, string next, string purpose)
    {
        var properties = new AuthenticationProperties { RedirectUri = Path + next };
        properties.Items[PurposeKey] = purpose;
        try
        {
            await context.ChallengeAsync(Scheme, properties);
            return Results.Empty;
        }
        catch (InvalidOperationException exception)
        {
            // Vigil ne répond pas : sa configuration n'a pas pu être lue.
            Logger(context).LogError(exception, "Vigil est injoignable");
            return TypedResults.LocalRedirect(Result("unavailable"));
        }
    }

    /// <summary>Identifiant Vigil, si la réponse correspond bien à ce qui avait été demandé.</summary>
    private static async Task<string?> TakeSubjectAsync(HttpContext context, string purpose)
    {
        var result = await context.AuthenticateAsync(ExternalScheme);
        await context.SignOutAsync(ExternalScheme);
        return result.Succeeded && result.Properties.Items.TryGetValue(PurposeKey, out var actual) && actual == purpose
            ? result.Principal.FindFirst("sub")?.Value
            : null;
    }

    private static async Task<RedirectHttpResult> LoginDoneAsync(HttpContext context, AppDbContext db)
    {
        var subject = await TakeSubjectAsync(context, LoginPurpose);
        if (subject is null) return TypedResults.LocalRedirect(Result("failed"));

        var user = await db.Users.SingleOrDefaultAsync(user => user.VigilSubject == subject);
        if (user is null) return TypedResults.LocalRedirect(Result("not-linked"));

        await context.OpenSessionAsync(user);
        return TypedResults.LocalRedirect(Result("signed-in"));
    }

    private static async Task<RedirectHttpResult> LinkDoneAsync(HttpContext context, AppDbContext db, IConfiguration configuration)
    {
        var user = await db.Users.FindAsync(context.User.UserId());
        var subject = await TakeSubjectAsync(context, LinkPurpose(context.User.UserId()));
        if (user is null || subject is null || !CanLink(user, configuration)) return TypedResults.LocalRedirect(Result("failed"));

        user.VigilSubject = subject;
        try
        {
            await db.SaveChangesAsync();
        }
        catch (DbUpdateException)
        {
            return TypedResults.LocalRedirect(Result("failed"));
        }

        return TypedResults.LocalRedirect(Result("linked"));
    }
}
