using System.Collections.Concurrent;
using System.Net.Http.Json;
using MasterPiano.Api.Auth;
using MasterPiano.Api.Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace MasterPiano.Api.Tests;

public sealed class FakeMail : IMailSender
{
    public ConcurrentDictionary<string, string> Codes { get; } = new();
    public bool Available { get; set; } = true;
    public bool Fails { get; set; }

    public Task SendCodeAsync(string email, string code, CancellationToken cancellationToken)
    {
        if (Fails) throw new IOException("Serveur d'envoi injoignable");
        Codes[email] = code;
        return Task.CompletedTask;
    }
}

public sealed class FakeClock : TimeProvider
{
    public TimeSpan Ahead { get; set; }
    public override DateTimeOffset GetUtcNow() => DateTimeOffset.UtcNow + Ahead;
}

/// <summary>L'API sur une base PostgreSQL jetable, supprimée à la fin du test.</summary>
public class ApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    private readonly string _connectionString =
        $"Host=127.0.0.1;Port=5433;Database=test_{Guid.NewGuid():N};Username=masterpiano;Password=masterpiano-dev";

    public FakeMail Mail { get; } = new();
    public FakeClock Clock { get; } = new();
    public Dictionary<string, string> Settings { get; } = new()
    {
        ["Limits:CodesPerAddress"] = "1000", ["Limits:AttemptsPerAddress"] = "1000"
    };

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        // Comme en ligne : cookies réservés au HTTPS.
        builder.UseEnvironment("Production");
        builder.UseSetting("ConnectionStrings:Default", _connectionString);
        foreach (var (key, value) in Settings) builder.UseSetting(key, value);
        builder.ConfigureServices(services =>
        {
            services.RemoveAll<IMailSender>();
            services.AddSingleton<IMailSender>(Mail);
            services.RemoveAll<TimeProvider>();
            services.AddSingleton<TimeProvider>(Clock);
        });
    }

    public HttpClient NewBrowser() =>
        CreateClient(new() { BaseAddress = new("https://localhost"), AllowAutoRedirect = false });

    public static string NewEmail() => $"{Guid.NewGuid():N}@example.com";

    public async Task<Guid> RequestCodeAsync(HttpClient browser, string email)
    {
        var response = await browser.PostAsJsonAsync("/api/auth/code", new CodeRequest(email));
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<CodeSent>())!.Request;
    }

    public async Task<Account> SignInAsync(HttpClient browser, string email)
    {
        var request = await RequestCodeAsync(browser, email);
        var response = await browser.PostAsJsonAsync("/api/auth/verify", new CodeAttempt(request, Mail.Codes[email]));
        response.EnsureSuccessStatusCode();
        return (await response.Content.ReadFromJsonAsync<Account>())!;
    }

    public async Task<(HttpClient Browser, Account Account)> NewUserAsync()
    {
        var browser = NewBrowser();
        return (browser, await SignInAsync(browser, NewEmail()));
    }

    public async Task<T> QueryAsync<T>(Func<AppDbContext, Task<T>> query)
    {
        await using var scope = Services.CreateAsyncScope();
        return await query(scope.ServiceProvider.GetRequiredService<AppDbContext>());
    }

    public Task InitializeAsync() => Task.CompletedTask;

    async Task IAsyncLifetime.DisposeAsync()
    {
        await QueryAsync(db => db.Database.EnsureDeletedAsync());
        await base.DisposeAsync();
    }
}

public static class BrowserExtensions
{
    public static async Task<Account?> AccountAsync(this HttpClient browser) =>
        (await browser.GetFromJsonAsync<Session>("/api/account"))!.Account;
}
