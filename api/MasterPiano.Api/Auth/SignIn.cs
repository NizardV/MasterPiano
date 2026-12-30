using System.Net.Mail;
using System.Security.Cryptography;
using System.Text;
using MasterPiano.Api.Data;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace MasterPiano.Api.Auth;

public record CodeRequest(string Email);
public record CodeSent(Guid Request);
public record CodeAttempt(Guid Request, string Code);

/// <summary>
/// Connexion par code à usage unique envoyé par e-mail. Le compte est créé au premier code validé.
/// Aucune réponse ne dit si une adresse a déjà un compte.
/// </summary>
public static class SignIn
{
    public const int MaxAttempts = 5;
    private const int CodesPerHour = 5;
    private const int CodesPerDay = 10;
    private static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(10);
    private static readonly TimeSpan Pause = TimeSpan.FromSeconds(45);

    public static void MapSignIn(this IEndpointRouteBuilder routes)
    {
        var group = routes.MapGroup("/api/auth");
        group.MapPost("/code", SendAsync).RequireRateLimiting(AuthSetup.CodePolicy);
        group.MapPost("/verify", VerifyAsync).RequireRateLimiting(AuthSetup.AttemptPolicy);
    }

    private static IDataProtector Protector(IDataProtectionProvider provider) => provider.CreateProtector("sign-in-code");

    private static ProblemHttpResult Refuse(int status, string title) => TypedResults.Problem(title: title, statusCode: status);

    private static async Task<Results<Ok<CodeSent>, ProblemHttpResult>> SendAsync(
        CodeRequest request, AppDbContext db, IMailSender mail, IDataProtectionProvider protection,
        IConfiguration configuration, TimeProvider clock, ILoggerFactory loggers, CancellationToken cancellationToken)
    {
        if (!mail.Available) return Refuse(503, "La connexion n'est pas disponible pour le moment.");
        var email = Normalize(request.Email);
        if (email is null) return Refuse(400, "Cette adresse e-mail n'est pas valide.");

        var now = clock.GetUtcNow();
        // Une demande à la fois : des demandes simultanées ne contournent pas les limites.
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await db.Database.ExecuteSqlAsync($"SELECT pg_advisory_xact_lock(1)", cancellationToken);
        var recent = await db.SignInCodes.Where(code => code.Email == email && code.CreatedAt > now.AddDays(-1))
            .Select(code => code.CreatedAt).ToListAsync(cancellationToken);
        if (recent.Any(sentAt => sentAt > now - Pause)) return Refuse(429, "Un code vient d'être envoyé. Attends une minute avant d'en redemander un.");
        if (recent.Count(sentAt => sentAt > now.AddHours(-1)) >= CodesPerHour || recent.Count >= CodesPerDay)
        {
            return Refuse(429, "Trop de codes demandés pour cette adresse. Réessaie plus tard.");
        }

        // Le service d'envoi limite le nombre d'e-mails par jour.
        if (await db.SignInCodes.CountAsync(code => code.CreatedAt > now.AddDays(-1), cancellationToken)
            >= configuration.GetValue("Limits:CodesPerDay", 80))
        {
            loggers.CreateLogger(typeof(SignIn)).LogWarning("Limite quotidienne d'e-mails atteinte");
            return Refuse(503, "Trop de connexions aujourd'hui. Réessaie demain.");
        }

        var value = RandomNumberGenerator.GetInt32(1_000_000).ToString("D6");
        var code = new SignInCode
        {
            Email = email, ProtectedCode = Protector(protection).Protect(value), CreatedAt = now, ExpiresAt = now + Lifetime
        };
        db.SignInCodes.Add(code);
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);

        try
        {
            await mail.SendCodeAsync(email, value, cancellationToken);
        }
        catch (Exception exception) when (exception is not OperationCanceledException)
        {
            loggers.CreateLogger(typeof(SignIn)).LogError(exception, "L'envoi d'un code a échoué");
            return Refuse(503, "L'e-mail n'a pas pu partir. Réessaie dans une minute.");
        }

        return TypedResults.Ok(new CodeSent(code.Id));
    }

    private static async Task<Results<Ok<Account>, ProblemHttpResult>> VerifyAsync(
        CodeAttempt attempt, HttpContext context, AppDbContext db, IDataProtectionProvider protection,
        IConfiguration configuration, TimeProvider clock, CancellationToken cancellationToken)
    {
        var refusal = Refuse(400, "Code incorrect ou expiré.");
        var now = clock.GetUtcNow();
        // L'essai est compté avant la comparaison : des essais simultanés ne contournent pas la limite.
        var counted = await db.SignInCodes
            .Where(code => code.Id == attempt.Request && !code.Used && code.ExpiresAt > now && code.Attempts < MaxAttempts)
            .ExecuteUpdateAsync(set => set.SetProperty(code => code.Attempts, code => code.Attempts + 1), cancellationToken);
        if (counted == 0) return refusal;

        var code = await db.SignInCodes.AsNoTracking().SingleAsync(code => code.Id == attempt.Request, cancellationToken);
        string expected;
        try
        {
            expected = Protector(protection).Unprotect(code.ProtectedCode);
        }
        catch (CryptographicException)
        {
            return refusal;
        }

        if (!CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(expected), Encoding.UTF8.GetBytes(attempt.Code)))
        {
            return refusal;
        }

        var consumed = await db.SignInCodes.Where(other => other.Id == code.Id && !other.Used)
            .ExecuteUpdateAsync(set => set.SetProperty(other => other.Used, true), cancellationToken);
        if (consumed == 0) return refusal;

        // Deux premières connexions simultanées ne créent qu'un compte.
        await db.Database.ExecuteSqlAsync(
            $"""
            INSERT INTO "Users" ("Id", "Email", "CreatedAt", "LastSeenAt", "SessionVersion")
            VALUES ({Guid.CreateVersion7()}, {code.Email}, {now}, {now}, 0)
            ON CONFLICT ("Email") DO UPDATE SET "LastSeenAt" = excluded."LastSeenAt"
            """, cancellationToken);
        var user = await db.Users.SingleAsync(user => user.Email == code.Email, cancellationToken);
        await context.OpenSessionAsync(user);
        return TypedResults.Ok(Account.From(user, configuration));
    }

    public static string? Normalize(string email)
    {
        var trimmed = email.Trim().ToLowerInvariant();
        return trimmed.Length <= 254
            && !trimmed.Any(character => char.IsWhiteSpace(character) || char.IsControl(character) || character is '/' or '\\' or '"')
            && MailAddress.TryCreate(trimmed, out var address)
            && address.Address == trimmed
            && address.Host.Contains('.')
                ? trimmed
                : null;
    }
}
