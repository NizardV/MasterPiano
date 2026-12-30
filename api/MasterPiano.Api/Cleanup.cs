using MasterPiano.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace MasterPiano.Api;

/// <summary>Chaque jour, efface les codes périmés et les comptes inutilisés depuis trois ans.</summary>
public class Cleanup(IServiceScopeFactory scopes, TimeProvider clock, ILogger<Cleanup> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromDays(1), clock);
        do
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                await RunAsync(scope.ServiceProvider.GetRequiredService<AppDbContext>(), clock.GetUtcNow(), stoppingToken);
            }
            catch (Exception exception) when (exception is not OperationCanceledException)
            {
                logger.LogError(exception, "Le nettoyage quotidien a échoué");
            }
        }
        while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    public static async Task RunAsync(AppDbContext db, DateTimeOffset now, CancellationToken cancellationToken)
    {
        await db.SignInCodes.Where(code => code.CreatedAt < now.AddDays(-1)).ExecuteDeleteAsync(cancellationToken);
        await db.Users.Where(user => user.LastSeenAt < now.AddYears(-3)).ExecuteDeleteAsync(cancellationToken);
    }
}
