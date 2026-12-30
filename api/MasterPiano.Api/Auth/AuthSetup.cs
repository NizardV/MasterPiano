using System.Net;
using System.Net.Sockets;
using System.Security.Claims;
using System.Threading.RateLimiting;
using MasterPiano.Api.Data;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.EntityFrameworkCore;

namespace MasterPiano.Api.Auth;

public static class AuthSetup
{
    public const string CodePolicy = "code";
    public const string AttemptPolicy = "attempt";
    public const string UserPolicy = "user";
    private const string VersionClaim = "version";

    public static void AddMasterPianoAuth(
        this IServiceCollection services, IConfiguration configuration, IHostEnvironment environment)
    {
        services.AddSingleton<IMailSender, MailSender>();

        services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
            .AddCookie(options =>
            {
                // « __Host- » : le navigateur refuse ce cookie hors HTTPS ou venu d'un autre sous-domaine.
                options.Cookie.Name = environment.IsDevelopment() ? "masterpiano" : "__Host-masterpiano";
                options.Cookie.HttpOnly = true;
                options.Cookie.SameSite = SameSiteMode.Lax;
                options.Cookie.SecurePolicy = environment.IsDevelopment()
                    ? CookieSecurePolicy.SameAsRequest
                    : CookieSecurePolicy.Always;
                options.ExpireTimeSpan = TimeSpan.FromDays(60);
                options.SlidingExpiration = true;
                options.Events.OnValidatePrincipal = ValidateAsync;
                // Une API répond par un code HTTP, pas par une redirection vers une page.
                options.Events.OnRedirectToLogin = context =>
                {
                    context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                    return Task.CompletedTask;
                };
            })
            .AddVigil(configuration, environment);
        services.AddAuthorization();

        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.AddPolicy(CodePolicy, context => PerAddress(context, "Limits:CodesPerAddress", 10, TimeSpan.FromHours(1)));
            options.AddPolicy(AttemptPolicy, context => PerAddress(context, "Limits:AttemptsPerAddress", 20, TimeSpan.FromMinutes(1)));
            options.AddPolicy(UserPolicy, context => RateLimitPartition.GetFixedWindowLimiter(
                context.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "",
                _ => new FixedWindowRateLimiterOptions { PermitLimit = 60, Window = TimeSpan.FromMinutes(1) }));
        });
    }

    private static RateLimitPartition<string> PerAddress(HttpContext context, string setting, int limit, TimeSpan window)
    {
        var permitLimit = context.RequestServices.GetRequiredService<IConfiguration>().GetValue(setting, limit);
        return RateLimitPartition.GetFixedWindowLimiter(
            Network(context.Connection.RemoteIpAddress),
            _ => new FixedWindowRateLimiterOptions { PermitLimit = permitLimit, Window = window });
    }

    /// <summary>Une connexion IPv6 dispose de milliards d'adresses : elles comptent ensemble.</summary>
    public static string Network(IPAddress? address)
    {
        if (address is null) return "unknown";
        if (address.IsIPv4MappedToIPv6) address = address.MapToIPv4();
        return address.AddressFamily == AddressFamily.InterNetworkV6
            ? Convert.ToHexString(address.GetAddressBytes(), 0, 8)
            : address.ToString();
    }

    public static Guid UserId(this ClaimsPrincipal principal) =>
        Guid.Parse(principal.FindFirstValue(ClaimTypes.NameIdentifier)!);

    public static Task OpenSessionAsync(this HttpContext context, User user)
    {
        var identity = new ClaimsIdentity(
            [
                new(ClaimTypes.NameIdentifier, user.Id.ToString()),
                new(VersionClaim, user.SessionVersion.ToString())
            ],
            CookieAuthenticationDefaults.AuthenticationScheme);
        return context.SignInAsync(new ClaimsPrincipal(identity), new AuthenticationProperties { IsPersistent = true });
    }

    /// <summary>Un compte supprimé ou déconnecté partout perd ses sessions immédiatement.</summary>
    private static async Task ValidateAsync(CookieValidatePrincipalContext context)
    {
        var services = context.HttpContext.RequestServices;
        var db = services.GetRequiredService<AppDbContext>();
        var id = context.Principal!.UserId();
        var user = await db.Users.AsNoTracking().SingleOrDefaultAsync(user => user.Id == id);
        if (user is null || user.SessionVersion.ToString() != context.Principal!.FindFirstValue(VersionClaim))
        {
            context.RejectPrincipal();
            await context.HttpContext.SignOutAsync();
            return;
        }

        var now = services.GetRequiredService<TimeProvider>().GetUtcNow();
        if (now - user.LastSeenAt > TimeSpan.FromDays(1))
        {
            await db.Users.Where(user => user.Id == id)
                .ExecuteUpdateAsync(set => set.SetProperty(user => user.LastSeenAt, now));
        }
    }
}
