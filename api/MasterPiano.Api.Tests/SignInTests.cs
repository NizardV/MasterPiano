using System.Net;
using System.Net.Http.Json;
using MasterPiano.Api.Auth;
using MasterPiano.Api.Progress;
using Microsoft.EntityFrameworkCore;

namespace MasterPiano.Api.Tests;

public sealed class SignInTests(ApiFactory api) : IClassFixture<ApiFactory>, IDisposable
{
    public void Dispose()
    {
        api.Clock.Ahead = TimeSpan.Zero;
        api.Mail.Fails = false;
        api.Mail.Available = true;
    }

    private static Task<HttpResponseMessage> VerifyAsync(HttpClient browser, Guid request, string code) =>
        browser.PostAsJsonAsync("/api/auth/verify", new CodeAttempt(request, code));

    private static string Wrong(string code) => code == "000000" ? "111111" : "000000";

    [Fact]
    public async Task A_code_creates_the_account_then_finds_it_again()
    {
        var email = ApiFactory.NewEmail();
        var computer = api.NewBrowser();
        Assert.Null(await computer.AccountAsync());

        var created = await api.SignInAsync(computer, $" {email.ToUpperInvariant()} ".Trim().ToLowerInvariant());
        api.Clock.Ahead = TimeSpan.FromMinutes(1);
        var phone = api.NewBrowser();
        var found = await api.SignInAsync(phone, email);

        Assert.Equal(created, found);
        Assert.Equal(new Account(created.Id, email, null), await computer.AccountAsync());
    }

    [Fact]
    public async Task The_session_cookie_is_protected()
    {
        var browser = api.NewBrowser();
        var email = ApiFactory.NewEmail();
        var request = await api.RequestCodeAsync(browser, email);

        var response = await VerifyAsync(browser, request, api.Mail.Codes[email]);

        var cookie = Assert.Single(response.Headers.GetValues("Set-Cookie")).ToLowerInvariant();
        Assert.StartsWith("__host-masterpiano=", cookie);
        Assert.Contains("httponly", cookie);
        Assert.Contains("secure", cookie);
        Assert.Contains("samesite=lax", cookie);
        Assert.Contains("path=/", cookie);
        Assert.DoesNotContain("domain=", cookie);
        Assert.Contains("no-store", response.Headers.CacheControl!.ToString());
    }

    [Fact]
    public async Task A_code_works_once()
    {
        var email = ApiFactory.NewEmail();
        var request = await api.RequestCodeAsync(api.NewBrowser(), email);
        var code = api.Mail.Codes[email];

        var answers = await Task.WhenAll(Enumerable.Range(0, 4).Select(_ => VerifyAsync(api.NewBrowser(), request, code)));

        Assert.Single(answers, answer => answer.IsSuccessStatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await VerifyAsync(api.NewBrowser(), request, code)).StatusCode);
    }

    [Fact]
    public async Task Five_wrong_attempts_disable_the_code_even_at_once()
    {
        var email = ApiFactory.NewEmail();
        var request = await api.RequestCodeAsync(api.NewBrowser(), email);
        var code = api.Mail.Codes[email];

        await Task.WhenAll(Enumerable.Range(0, 20).Select(_ => VerifyAsync(api.NewBrowser(), request, Wrong(code))));

        Assert.Equal(HttpStatusCode.BadRequest, (await VerifyAsync(api.NewBrowser(), request, code)).StatusCode);
        Assert.Equal(SignIn.MaxAttempts, await api.QueryAsync(db =>
            db.SignInCodes.Where(sent => sent.Id == request).Select(sent => sent.Attempts).SingleAsync()));
    }

    [Fact]
    public async Task A_code_expires_after_ten_minutes()
    {
        var email = ApiFactory.NewEmail();
        var request = await api.RequestCodeAsync(api.NewBrowser(), email);
        api.Clock.Ahead = TimeSpan.FromMinutes(10);

        Assert.Equal(HttpStatusCode.BadRequest, (await VerifyAsync(api.NewBrowser(), request, api.Mail.Codes[email])).StatusCode);
    }

    [Fact]
    public async Task A_code_only_opens_the_request_it_was_sent_for()
    {
        var email = ApiFactory.NewEmail();
        await api.RequestCodeAsync(api.NewBrowser(), email);
        var other = await api.RequestCodeAsync(api.NewBrowser(), ApiFactory.NewEmail());
        var code = api.Mail.Codes[email];

        Assert.Equal(HttpStatusCode.BadRequest, (await VerifyAsync(api.NewBrowser(), Guid.NewGuid(), code)).StatusCode);
        // Une chance sur un million que les deux codes soient égaux.
        Assert.Equal(HttpStatusCode.BadRequest, (await VerifyAsync(api.NewBrowser(), other, code)).StatusCode);
    }

    [Fact]
    public async Task The_code_is_not_stored_in_clear()
    {
        var email = ApiFactory.NewEmail();
        var request = await api.RequestCodeAsync(api.NewBrowser(), email);

        var stored = await api.QueryAsync(db => db.SignInCodes.SingleAsync(code => code.Id == request));

        Assert.DoesNotContain(api.Mail.Codes[email], stored.ProtectedCode);
        Assert.True(stored.ProtectedCode.Length > 50);
    }

    [Fact]
    public async Task An_address_receives_a_limited_number_of_codes()
    {
        var email = ApiFactory.NewEmail();
        Task<HttpResponseMessage> AskAsync() => api.NewBrowser().PostAsJsonAsync("/api/auth/code", new CodeRequest(email));

        var together = await Task.WhenAll(Enumerable.Range(0, 5).Select(_ => AskAsync()));
        Assert.Single(together, answer => answer.IsSuccessStatusCode);

        for (var i = 1; i < 5; i++)
        {
            api.Clock.Ahead = TimeSpan.FromMinutes(i);
            Assert.Equal(HttpStatusCode.OK, (await AskAsync()).StatusCode);
        }

        api.Clock.Ahead = TimeSpan.FromMinutes(5);
        Assert.Equal(HttpStatusCode.TooManyRequests, (await AskAsync()).StatusCode);
        api.Clock.Ahead = TimeSpan.FromMinutes(66);
        Assert.Equal(HttpStatusCode.OK, (await AskAsync()).StatusCode);
    }

    [Theory]
    [InlineData("")]
    [InlineData("personne")]
    [InlineData("a@b")]
    [InlineData("a@example.com, b@example.com")]
    [InlineData("Nom <a@example.com>")]
    [InlineData("a@example.com\r\nBcc: b@example.com")]
    [InlineData("../../a@example.com")]
    public async Task A_wrong_address_is_refused(string email)
    {
        var response = await api.NewBrowser().PostAsJsonAsync("/api/auth/code", new CodeRequest(email));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Without_mail_the_sign_in_is_not_offered()
    {
        api.Mail.Available = false;
        var browser = api.NewBrowser();

        Assert.Equal(new Session(false, null), await browser.GetFromJsonAsync<Session>("/api/account"));
        var response = await browser.PostAsJsonAsync("/api/auth/code", new CodeRequest(ApiFactory.NewEmail()));
        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
    }

    [Fact]
    public async Task A_failed_mail_is_reported()
    {
        api.Mail.Fails = true;

        var response = await api.NewBrowser().PostAsJsonAsync("/api/auth/code", new CodeRequest(ApiFactory.NewEmail()));

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        Assert.Contains("mail", await response.Content.ReadAsStringAsync());
    }

    [Theory]
    [InlineData("cross-site")]
    [InlineData("same-site")]
    public async Task Another_site_cannot_write(string site)
    {
        var (browser, _) = await api.NewUserAsync();
        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/account/sign-out");
        request.Headers.Add("Sec-Fetch-Site", site);

        Assert.Equal(HttpStatusCode.Forbidden, (await browser.SendAsync(request)).StatusCode);
        Assert.NotNull(await browser.AccountAsync());
    }

    [Fact]
    public async Task Signing_out_closes_only_this_session()
    {
        var email = ApiFactory.NewEmail();
        var computer = api.NewBrowser();
        var phone = api.NewBrowser();
        await api.SignInAsync(computer, email);
        api.Clock.Ahead = TimeSpan.FromMinutes(1);
        await api.SignInAsync(phone, email);

        await computer.PostAsync("/api/account/sign-out", null);

        Assert.Null(await computer.AccountAsync());
        Assert.NotNull(await phone.AccountAsync());
    }

    [Fact]
    public async Task Signing_out_everywhere_closes_every_session()
    {
        var email = ApiFactory.NewEmail();
        var computer = api.NewBrowser();
        var phone = api.NewBrowser();
        await api.SignInAsync(computer, email);
        api.Clock.Ahead = TimeSpan.FromMinutes(1);
        await api.SignInAsync(phone, email);

        Assert.Equal(HttpStatusCode.NoContent, (await computer.PostAsync("/api/account/sign-out-everywhere", null)).StatusCode);

        Assert.Null(await phone.AccountAsync());
        Assert.Null(await computer.AccountAsync());
    }

    [Fact]
    public async Task Deleting_the_account_erases_everything()
    {
        var (browser, account) = await api.NewUserAsync();
        var saved = await browser.PutAsJsonAsync("/api/progress", new DeviceProgress(
            account.Id, Guid.NewGuid(), new() { ["touches"] = new(true, 1) }, new() { ["lecture"] = new(1, 2) },
            new() { ["lecture"] = new(new() { ["\"C4\""] = 2 }, 1) }));
        saved.EnsureSuccessStatusCode();

        Assert.Equal(HttpStatusCode.NoContent, (await browser.DeleteAsync("/api/account")).StatusCode);

        Assert.Null(await browser.AccountAsync());
        Assert.False(await api.QueryAsync(async db =>
            await db.Users.AnyAsync(user => user.Id == account.Id)
            || await db.Lessons.AnyAsync(lesson => lesson.UserId == account.Id)
            || await db.Scores.AnyAsync(score => score.UserId == account.Id)
            || await db.WeakItems.AnyAsync(weak => weak.UserId == account.Id)
            || await db.SignInCodes.AnyAsync(code => code.Email == account.Email)));
    }

    [Theory]
    [InlineData("POST", "/api/account/sign-out-everywhere")]
    [InlineData("DELETE", "/api/account")]
    [InlineData("GET", "/api/progress?device=00000000-0000-0000-0000-000000000001")]
    [InlineData("PUT", "/api/progress")]
    public async Task Private_routes_need_a_session(string method, string path)
    {
        using var request = new HttpRequestMessage(new(method), path);
        if (method == "PUT") request.Content = JsonContent.Create(new { });

        Assert.Equal(HttpStatusCode.Unauthorized, (await api.NewBrowser().SendAsync(request)).StatusCode);
    }

    [Fact]
    public async Task The_cleanup_keeps_only_what_is_useful()
    {
        var (_, account) = await api.NewUserAsync();
        Task<(int Codes, int Users)> CountAsync() => api.QueryAsync(async db => (
            await db.SignInCodes.CountAsync(code => code.Email == account.Email),
            await db.Users.CountAsync(user => user.Id == account.Id)));
        Task RunAsync(TimeSpan later) => api.QueryAsync(async db =>
        {
            await Cleanup.RunAsync(db, DateTimeOffset.UtcNow + later, default);
            return true;
        });

        await RunAsync(TimeSpan.FromHours(23));
        Assert.Equal((1, 1), await CountAsync());
        await RunAsync(TimeSpan.FromDays(1000));
        Assert.Equal((0, 1), await CountAsync());
        await RunAsync(TimeSpan.FromDays(1100));
        Assert.Equal((0, 0), await CountAsync());
    }
}

public sealed class LimitTests
{
    [Fact]
    public async Task Requests_and_mails_are_limited()
    {
        await using var api = new ApiFactory { Settings = { ["Limits:CodesPerAddress"] = "4", ["Limits:CodesPerDay"] = "3", ["Limits:AttemptsPerAddress"] = "2" } };
        var browser = api.NewBrowser();
        async Task<HttpStatusCode> AskAsync() =>
            (await browser.PostAsJsonAsync("/api/auth/code", new CodeRequest(ApiFactory.NewEmail()))).StatusCode;
        async Task<HttpStatusCode> TryAsync() =>
            (await browser.PostAsJsonAsync("/api/auth/verify", new CodeAttempt(Guid.NewGuid(), "123456"))).StatusCode;

        for (var i = 0; i < 3; i++) Assert.Equal(HttpStatusCode.OK, await AskAsync());
        Assert.Equal(HttpStatusCode.ServiceUnavailable, await AskAsync());
        Assert.Equal(HttpStatusCode.TooManyRequests, await AskAsync());

        for (var i = 0; i < 2; i++) Assert.Equal(HttpStatusCode.BadRequest, await TryAsync());
        Assert.Equal(HttpStatusCode.TooManyRequests, await TryAsync());
        await ((IAsyncLifetime)api).DisposeAsync();
    }

    [Fact]
    public void Addresses_of_one_ipv6_connection_count_together()
    {
        static string Network(string address) => AuthSetup.Network(IPAddress.Parse(address));

        Assert.Equal(Network("2001:db8:1:2::1"), Network("2001:db8:1:2:ffff::9"));
        Assert.NotEqual(Network("2001:db8:1:2::1"), Network("2001:db8:1:3::1"));
        Assert.Equal("192.0.2.1", Network("::ffff:192.0.2.1"));
    }
}
