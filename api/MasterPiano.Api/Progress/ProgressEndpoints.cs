using System.Security.Claims;
using System.Text.Json;
using System.Text.RegularExpressions;
using MasterPiano.Api.Auth;
using MasterPiano.Api.Data;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace MasterPiano.Api.Progress;

public record LessonState(bool V, long T);
public record Score(int Ok, int N);
public record Weak(Dictionary<string, int> Items, long T);

/// <summary>Ce qu'un appareil sait : ses propres scores, et l'état le plus récent du reste.</summary>
/// <param name="User">Compte auquel l'appareil croit être relié : évite de mélanger deux comptes.</param>
public record DeviceProgress(
    Guid User, Guid Device, Dictionary<string, LessonState> Done, Dictionary<string, Score> Ex, Dictionary<string, Weak> Weak);

/// <param name="Mine">Scores de l'appareil qui demande.</param>
/// <param name="Others">Somme des scores des autres appareils.</param>
public record MergedProgress(
    Dictionary<string, LessonState> Done, Dictionary<string, Score> Mine, Dictionary<string, Score> Others,
    Dictionary<string, Weak> Weak);

/// <summary>
/// Synchronisation sans conflit : renvoyer deux fois la même chose ne change rien, et l'ordre n'a pas d'importance.
/// Le changement le plus récent gagne pour une leçon ; les scores s'additionnent entre appareils.
/// </summary>
public static partial class ProgressEndpoints
{
    private const int MaxLessons = 200;
    private const int MaxExercises = 30;
    private const int MaxDevices = 1000;
    private const int MaxItems = 400;
    private const int MaxAnswers = 10_000_000;

    public static void MapProgress(this IEndpointRouteBuilder routes)
    {
        var group = routes.MapGroup("/api/progress").RequireAuthorization().RequireRateLimiting(AuthSetup.UserPolicy);
        group.MapGet("/", (Guid device, ClaimsPrincipal principal, AppDbContext db, CancellationToken cancellationToken) =>
            ReadAsync(db, principal.UserId(), device, cancellationToken));
        group.MapPut("/", SaveAsync);
    }

    [GeneratedRegex("^[a-z0-9-]{1,40}$")]
    private static partial Regex LessonName();

    [GeneratedRegex("^[a-z]{1,20}$")]
    private static partial Regex ExerciseName();

    private static bool IsValid(DeviceProgress sent) =>
        sent.Done.Count <= MaxLessons && sent.Done.All(lesson => lesson.Value is not null && LessonName().IsMatch(lesson.Key) && lesson.Value.T >= 0)
        && sent.Ex.Count <= MaxExercises && sent.Ex.All(score => score.Value is not null && ExerciseName().IsMatch(score.Key)
            && score.Value.Ok >= 0 && score.Value.Ok <= score.Value.N && score.Value.N <= MaxAnswers)
        && sent.Weak.Count <= MaxExercises && sent.Weak.All(weak => weak.Value is not null && ExerciseName().IsMatch(weak.Key) && weak.Value.T >= 0
            && weak.Value.Items.Count <= MaxItems
            && weak.Value.Items.All(item => item.Key.Length <= 60 && !item.Key.Contains('\0') && item.Value is >= 0 and <= 6));

    private static async Task<Results<Ok<MergedProgress>, ProblemHttpResult>> SaveAsync(
        DeviceProgress sent, ClaimsPrincipal principal, AppDbContext db, TimeProvider clock, CancellationToken cancellationToken)
    {
        if (!IsValid(sent)) return TypedResults.Problem(title: "Progression illisible.", statusCode: 400);

        var user = principal.UserId();
        if (sent.User != user) return TypedResults.Problem(title: "Un autre compte est connecté.", statusCode: 409);

        // Une horloge en avance ne doit pas bloquer les changements suivants.
        var latest = clock.GetUtcNow().AddMinutes(5).ToUnixTimeMilliseconds();

        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        // Deux appareils du même compte passent l'un après l'autre.
        await db.Database.ExecuteSqlAsync($"""SELECT 1 FROM "Users" WHERE "Id" = {user} FOR UPDATE""", cancellationToken);

        foreach (var (lesson, state) in sent.Done)
        {
            await db.Database.ExecuteSqlAsync(
                $"""
                INSERT INTO "Lessons" ("UserId", "Lesson", "Done", "ChangedAt")
                VALUES ({user}, {lesson}, {state.V}, {Math.Min(state.T, latest)})
                ON CONFLICT ("UserId", "Lesson") DO UPDATE SET "Done" = excluded."Done", "ChangedAt" = excluded."ChangedAt"
                WHERE excluded."ChangedAt" > "Lessons"."ChangedAt"
                """, cancellationToken);
        }

        foreach (var (exercise, score) in sent.Ex)
        {
            await db.Database.ExecuteSqlAsync(
                $"""
                INSERT INTO "Scores" ("UserId", "Device", "Exercise", "Correct", "Answers")
                VALUES ({user}, {sent.Device}, {exercise}, {score.Ok}, {score.N})
                ON CONFLICT ("UserId", "Device", "Exercise") DO UPDATE SET "Correct" = excluded."Correct", "Answers" = excluded."Answers"
                WHERE excluded."Answers" > "Scores"."Answers"
                """, cancellationToken);
        }

        foreach (var (exercise, weak) in sent.Weak)
        {
            await db.Database.ExecuteSqlAsync(
                $"""
                INSERT INTO "WeakItems" ("UserId", "Exercise", "Items", "ChangedAt")
                VALUES ({user}, {exercise}, {JsonSerializer.Serialize(weak.Items)}::jsonb, {Math.Min(weak.T, latest)})
                ON CONFLICT ("UserId", "Exercise") DO UPDATE SET "Items" = excluded."Items", "ChangedAt" = excluded."ChangedAt"
                WHERE excluded."ChangedAt" > "WeakItems"."ChangedAt"
                """, cancellationToken);
        }

        // Un compte ne peut pas servir à remplir la base.
        if (await db.Lessons.CountAsync(lesson => lesson.UserId == user, cancellationToken) > MaxLessons
            || await db.WeakItems.CountAsync(weak => weak.UserId == user, cancellationToken) > MaxExercises
            || await db.Scores.CountAsync(score => score.UserId == user && score.Device == sent.Device, cancellationToken) > MaxExercises
            || await db.Scores.Where(score => score.UserId == user).Select(score => score.Device).Distinct().CountAsync(cancellationToken) > MaxDevices)
        {
            return TypedResults.Problem(title: "Trop de données pour ce compte.", statusCode: 400);
        }

        await transaction.CommitAsync(cancellationToken);
        return TypedResults.Ok(await ReadAsync(db, user, sent.Device, cancellationToken));
    }

    private static async Task<MergedProgress> ReadAsync(AppDbContext db, Guid user, Guid device, CancellationToken cancellationToken)
    {
        var lessons = await db.Lessons.AsNoTracking().Where(lesson => lesson.UserId == user).ToListAsync(cancellationToken);
        var scores = await db.Scores.AsNoTracking().Where(score => score.UserId == user).ToListAsync(cancellationToken);
        var weak = await db.WeakItems.AsNoTracking().Where(weak => weak.UserId == user).ToListAsync(cancellationToken);

        Dictionary<string, Score> Sum(bool mine) => scores.Where(score => score.Device == device == mine)
            .GroupBy(score => score.Exercise)
            .ToDictionary(group => group.Key, group => new Score(
                (int)Math.Min(int.MaxValue, group.Sum(score => (long)score.Correct)),
                (int)Math.Min(int.MaxValue, group.Sum(score => (long)score.Answers))));

        return new MergedProgress(
            lessons.ToDictionary(lesson => lesson.Lesson, lesson => new LessonState(lesson.Done, lesson.ChangedAt)),
            Sum(mine: true),
            Sum(mine: false),
            weak.ToDictionary(item => item.Exercise, item => new Weak(
                JsonSerializer.Deserialize<Dictionary<string, int>>(item.Items)!, item.ChangedAt)));
    }
}
