using System.Security.Claims;
using MasterPiano.Api.Data;
using Microsoft.AspNetCore.Authentication;
using Microsoft.EntityFrameworkCore;

namespace MasterPiano.Api.Auth;

/// <param name="Vigil">« linked » ou « available » pour le propriétaire du site, absent pour les autres.</param>
public record Account(Guid Id, string Email, string? Vigil)
{
    public static Account From(User user, IConfiguration configuration) => new(
        user.Id, user.Email,
        user.VigilSubject is not null ? "linked" : VigilSignIn.CanLink(user, configuration) ? "available" : null);
}

/// <param name="Available">Faux tant que l'envoi d'e-mails n'est pas configuré.</param>
public record Session(bool Available, Account? Account);

public static class AccountEndpoints
{
    public static void MapAccount(this IEndpointRouteBuilder routes)
    {
        var group = routes.MapGroup("/api/account");

        group.MapGet("/", async (ClaimsPrincipal principal, AppDbContext db, IMailSender mail, IConfiguration configuration) =>
        {
            var user = principal.Identity?.IsAuthenticated == true ? await db.Users.FindAsync(principal.UserId()) : null;
            return new Session(mail.Available, user is null ? null : Account.From(user, configuration));
        });

        group.MapPost("/sign-out", async (HttpContext context) =>
        {
            await context.SignOutAsync();
            return TypedResults.NoContent();
        });

        group.MapPost("/sign-out-everywhere", async (HttpContext context, AppDbContext db) =>
        {
            var id = context.User.UserId();
            await db.Users.Where(user => user.Id == id).ExecuteUpdateAsync(
                set => set.SetProperty(user => user.SessionVersion, user => user.SessionVersion + 1));
            await context.SignOutAsync();
            return TypedResults.NoContent();
        }).RequireAuthorization();

        // La progression part avec le compte.
        group.MapDelete("/", async (HttpContext context, AppDbContext db) =>
        {
            var id = context.User.UserId();
            var email = await db.Users.Where(user => user.Id == id).Select(user => user.Email).SingleAsync();
            await db.SignInCodes.Where(code => code.Email == email && code.Used).ExecuteDeleteAsync();
            await db.Users.Where(user => user.Id == id).ExecuteDeleteAsync();
            await context.SignOutAsync();
            return TypedResults.NoContent();
        }).RequireAuthorization();
    }
}
