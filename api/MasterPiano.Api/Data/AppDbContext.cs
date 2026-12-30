using Microsoft.EntityFrameworkCore;

namespace MasterPiano.Api.Data;

public class User
{
    public Guid Id { get; init; } = Guid.CreateVersion7();
    public required string Email { get; init; }
    public DateTimeOffset CreatedAt { get; init; }
    public DateTimeOffset LastSeenAt { get; set; }

    /// <summary>Change pour fermer toutes les sessions ouvertes.</summary>
    public int SessionVersion { get; set; }

    /// <summary>Identifiant du compte Vigil relié. Seul le propriétaire du site peut en avoir un.</summary>
    public string? VigilSubject { get; set; }
}

/// <summary>Code envoyé par e-mail. Gardé 24 h pour compter les envois, même utilisé.</summary>
public class SignInCode
{
    /// <summary>Connu du seul navigateur qui a demandé le code.</summary>
    public Guid Id { get; init; } = Guid.NewGuid();
    public required string Email { get; init; }
    public required string ProtectedCode { get; init; }
    public DateTimeOffset CreatedAt { get; init; }
    public DateTimeOffset ExpiresAt { get; init; }
    public int Attempts { get; set; }
    public bool Used { get; set; }
}

public class LessonProgress
{
    public Guid UserId { get; init; }
    public required string Lesson { get; init; }
    public bool Done { get; init; }
    /// <summary>Millisecondes Unix, comme dans le navigateur.</summary>
    public long ChangedAt { get; init; }
}

/// <summary>Total des réponses données sur un appareil : le score affiché est la somme des appareils.</summary>
public class ExerciseScore
{
    public Guid UserId { get; init; }
    public Guid Device { get; init; }
    public required string Exercise { get; init; }
    public int Correct { get; init; }
    public int Answers { get; init; }
}

public class WeakItems
{
    public Guid UserId { get; init; }
    public required string Exercise { get; init; }
    public required string Items { get; init; }
    public long ChangedAt { get; init; }
}

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<SignInCode> SignInCodes => Set<SignInCode>();
    public DbSet<LessonProgress> Lessons => Set<LessonProgress>();
    public DbSet<ExerciseScore> Scores => Set<ExerciseScore>();
    public DbSet<WeakItems> WeakItems => Set<WeakItems>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        builder.Entity<User>(user =>
        {
            user.Property(u => u.Id).ValueGeneratedNever();
            user.Property(u => u.Email).HasMaxLength(254);
            user.HasIndex(u => u.Email).IsUnique();
            user.Property(u => u.VigilSubject).HasMaxLength(255);
            user.HasIndex(u => u.VigilSubject).IsUnique();
        });
        builder.Entity<SignInCode>(code =>
        {
            code.Property(c => c.Id).ValueGeneratedNever();
            code.Property(c => c.Email).HasMaxLength(254);
            code.HasIndex(c => new { c.Email, c.CreatedAt });
            code.HasIndex(c => c.CreatedAt);
        });
        builder.Entity<LessonProgress>(lesson =>
        {
            lesson.HasKey(l => new { l.UserId, l.Lesson });
            lesson.Property(l => l.Lesson).HasMaxLength(40);
            lesson.HasOne<User>().WithMany().HasForeignKey(l => l.UserId);
        });
        builder.Entity<ExerciseScore>(score =>
        {
            score.HasKey(s => new { s.UserId, s.Device, s.Exercise });
            score.Property(s => s.Exercise).HasMaxLength(20);
            score.HasOne<User>().WithMany().HasForeignKey(s => s.UserId);
        });
        builder.Entity<WeakItems>(weak =>
        {
            weak.HasKey(w => new { w.UserId, w.Exercise });
            weak.Property(w => w.Exercise).HasMaxLength(20);
            weak.Property(w => w.Items).HasColumnType("jsonb");
            weak.HasOne<User>().WithMany().HasForeignKey(w => w.UserId);
        });
    }
}
