using System.Net;
using MasterPiano.Api.Auth;
using Microsoft.AspNetCore.Authentication.OpenIdConnect;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.DependencyInjection;

namespace MasterPiano.Api.Tests;

public sealed class VigilFactory : ApiFactory
{
    public const string Owner = "proprietaire@example.com";
    public FakeVigil Vigil { get; } = new();

    public VigilFactory()
    {
        Settings["Vigil:Authority"] = FakeVigil.Authority;
        Settings["Vigil:ClientId"] = FakeVigil.ClientId;
        Settings["Vigil:ClientSecret"] = FakeVigil.ClientSecret;
        Settings["Vigil:OwnerEmail"] = Owner;
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        base.ConfigureWebHost(builder);
        builder.ConfigureServices(services => services.Configure<OpenIdConnectOptions>(
            VigilSignIn.Scheme, options => options.BackchannelHttpHandler = Vigil));
    }
}

public sealed class VigilTests : IAsyncLifetime
{
    private readonly VigilFactory _api = new();

    public Task InitializeAsync() => Task.CompletedTask;
    public Task DisposeAsync() => ((IAsyncLifetime)_api).DisposeAsync();

    private async Task<HttpClient> OwnerAsync()
    {
        var browser = _api.NewBrowser();
        await _api.SignInAsync(browser, VigilFactory.Owner);
        return browser;
    }

    /// <summary>Suit tout le parcours et renvoie la dernière redirection vers l'application.</summary>
    private async Task<string> RunAsync(HttpClient browser, string action, string subject)
    {
        var start = await browser.GetAsync($"/api/auth/vigil/{action}");
        var back = await browser.GetAsync(_api.Vigil.Approve(start.Headers.Location!, subject));
        if (back.Headers.Location!.OriginalString.StartsWith("/?")) return back.Headers.Location.OriginalString;
        return (await browser.GetAsync(back.Headers.Location)).Headers.Location!.OriginalString;
    }

    [Fact]
    public async Task The_owner_links_then_signs_in_with_vigil()
    {
        var browser = await OwnerAsync();
        Assert.Equal("available", (await browser.AccountAsync())!.Vigil);

        Assert.Equal("/?vigil=linked", await RunAsync(browser, "link", "moi"));
        Assert.Equal("linked", (await browser.AccountAsync())!.Vigil);

        var phone = _api.NewBrowser();
        Assert.Equal("/?vigil=signed-in", await RunAsync(phone, "login", "moi"));
        Assert.Equal(await browser.AccountAsync(), await phone.AccountAsync());
    }

    [Fact]
    public async Task Another_user_never_sees_nor_links_vigil()
    {
        var (browser, account) = await _api.NewUserAsync();

        Assert.Null(account.Vigil);
        Assert.Null((await browser.AccountAsync())!.Vigil);
        Assert.Equal(HttpStatusCode.NotFound, (await browser.GetAsync("/api/auth/vigil/link")).StatusCode);
    }

    [Fact]
    public async Task An_unknown_vigil_account_opens_nothing()
    {
        await RunAsync(await OwnerAsync(), "link", "moi");
        var browser = _api.NewBrowser();

        Assert.Equal("/?vigil=not-linked", await RunAsync(browser, "login", "quelqu-un"));
        Assert.Null(await browser.AccountAsync());
    }

    [Fact]
    public async Task Linking_requires_a_session()
    {
        var browser = _api.NewBrowser();

        Assert.Equal(HttpStatusCode.Unauthorized, (await browser.GetAsync("/api/auth/vigil/link")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await browser.GetAsync("/api/auth/vigil/link/done")).StatusCode);
    }

    [Fact]
    public async Task A_sign_in_cannot_become_a_link()
    {
        var browser = await OwnerAsync();
        var start = await browser.GetAsync("/api/auth/vigil/login");
        await browser.GetAsync(_api.Vigil.Approve(start.Headers.Location!, "attaquant"));

        var done = await browser.GetAsync("/api/auth/vigil/link/done");

        Assert.Equal("/?vigil=failed", done.Headers.Location!.OriginalString);
        Assert.Equal("available", (await browser.AccountAsync())!.Vigil);
    }

    [Fact]
    public async Task A_link_cannot_move_to_another_account()
    {
        var browser = await OwnerAsync();
        var start = await browser.GetAsync("/api/auth/vigil/link");
        var back = await browser.GetAsync(_api.Vigil.Approve(start.Headers.Location!, "moi"));
        await _api.SignInAsync(browser, ApiFactory.NewEmail());

        var done = await browser.GetAsync(back.Headers.Location);

        Assert.Equal("/?vigil=failed", done.Headers.Location!.OriginalString);
    }

    [Fact]
    public async Task The_request_uses_pkce_and_asks_only_for_the_identifier()
    {
        var response = await _api.NewBrowser().GetAsync("/api/auth/vigil/login");

        var query = QueryHelpers.ParseQuery(response.Headers.Location!.Query);
        Assert.Equal("https://localhost/api/auth/vigil/callback", query["redirect_uri"]);
        Assert.Equal("code", query["response_type"]);
        Assert.Equal("S256", query["code_challenge_method"]);
        Assert.Equal("openid", query["scope"]);
    }

    [Fact]
    public async Task A_forged_or_foreign_answer_is_refused()
    {
        var start = await _api.NewBrowser().GetAsync("/api/auth/vigil/login");
        var foreign = await _api.NewBrowser().GetAsync(_api.Vigil.Approve(start.Headers.Location!, "moi"));
        Assert.Equal("/?vigil=failed", foreign.Headers.Location!.OriginalString);

        _api.Vigil.ForgeSignature = true;
        Assert.Equal("/?vigil=failed", await RunAsync(_api.NewBrowser(), "login", "moi"));
    }

    [Fact]
    public async Task Codes_still_work_when_vigil_is_down()
    {
        _api.Vigil.Down = true;

        var response = await _api.NewBrowser().GetAsync("/api/auth/vigil/login");

        Assert.Equal("/?vigil=unavailable", response.Headers.Location!.OriginalString);
        Assert.NotNull(await (await OwnerAsync()).AccountAsync());
    }

    [Fact]
    public async Task Without_settings_vigil_does_not_exist()
    {
        await using var api = new ApiFactory();

        Assert.Equal(HttpStatusCode.NotFound, (await api.NewBrowser().GetAsync("/api/auth/vigil/login")).StatusCode);
        await ((IAsyncLifetime)api).DisposeAsync();
    }
}
