using System.Net;
using MasterPiano.Api;
using MasterPiano.Api.Auth;
using MasterPiano.Api.Data;
using MasterPiano.Api.Progress;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

// Aucune requête légitime n'approche cette taille.
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = 256 * 1024);

builder.Services.AddProblemDetails();
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddDbContext<AppDbContext>((services, options) =>
    options.UseNpgsql(services.GetRequiredService<IConfiguration>().GetConnectionString("Default")));
builder.Services.ConfigureHttpJsonOptions(options =>
{
    // Un champ absent ou null alors qu'il est obligatoire donne une erreur 400.
    options.SerializerOptions.RespectNullableAnnotations = true;
    options.SerializerOptions.RespectRequiredConstructorParameters = true;
});

var dataProtection = builder.Services.AddDataProtection().SetApplicationName("MasterPiano");
if (builder.Configuration["DataProtection:KeysPath"] is { Length: > 0 } keysPath)
{
    // Sans clés conservées, chaque mise à jour déconnecterait tout le monde.
    dataProtection.PersistKeysToFileSystem(new DirectoryInfo(keysPath));
}

builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    // L'adresse du proxy dépend du réseau Docker. Le port n'est ouvert que sur 127.0.0.1 :
    // seul le nginx du serveur peut envoyer ces en-têtes.
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
});

builder.Services.AddMasterPianoAuth(builder.Configuration, builder.Environment);
builder.Services.AddHostedService<Cleanup>();

var app = builder.Build();

await using (var scope = app.Services.CreateAsyncScope())
{
    await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.MigrateAsync();
}

if (!app.Environment.IsDevelopment())
{
    app.UseForwardedHeaders();
    app.UseExceptionHandler();
}

// Une écriture demandée par un autre site est refusée, en plus de la protection des cookies.
app.Use((context, next) =>
{
    var site = context.Request.Headers["Sec-Fetch-Site"].ToString();
    var reads = HttpMethods.IsGet(context.Request.Method) || HttpMethods.IsHead(context.Request.Method);
    if (reads || site is "" or "same-origin")
    {
        context.Response.Headers.CacheControl = "no-store";
        return next(context);
    }

    context.Response.StatusCode = (int)HttpStatusCode.Forbidden;
    return Task.CompletedTask;
});

app.UseAuthentication();
app.UseRateLimiter();
app.UseAuthorization();

app.MapSignIn();
app.MapVigil();
app.MapAccount();
app.MapProgress();
app.MapGet("/api/health", async (AppDbContext db, CancellationToken cancellationToken) =>
    await db.Database.CanConnectAsync(cancellationToken)
        ? Results.Ok(new { status = "ok" })
        : Results.StatusCode(StatusCodes.Status503ServiceUnavailable));

app.Run();
