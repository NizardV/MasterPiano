using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;

namespace MasterPiano.Api.Auth;

public interface IMailSender
{
    /// <summary>Faux tant que l'envoi n'est pas configuré : la connexion n'est alors pas proposée.</summary>
    bool Available { get; }

    Task SendCodeAsync(string email, string code, CancellationToken cancellationToken);
}

/// <summary>Envoie par SMTP, ou écrit dans un dossier pendant le développement.</summary>
public class MailSender(IConfiguration configuration, IHostEnvironment environment) : IMailSender
{
    private readonly IConfigurationSection _settings = configuration.GetSection("Mail");

    private string? Folder => environment.IsDevelopment() ? _settings["Folder"] : null;

    public bool Available => Folder is { Length: > 0 }
        || (_settings["Host"] is { Length: > 0 } && _settings["Password"] is { Length: > 0 } && _settings["From"] is { Length: > 0 });

    public async Task SendCodeAsync(string email, string code, CancellationToken cancellationToken)
    {
        if (Folder is { Length: > 0 } folder)
        {
            Directory.CreateDirectory(folder);
            await File.WriteAllTextAsync(Path.Combine(folder, $"{email}.txt"), code, cancellationToken);
            return;
        }

        var message = new MimeMessage
        {
            Subject = $"{code} : ton code MasterPiano",
            Body = new TextPart("plain")
            {
                Text = $"""
                    Ton code de connexion à MasterPiano :

                    {code}

                    Il est valable 10 minutes et ne sert qu'une fois. Ne le donne à personne.
                    Si tu n'as rien demandé, ignore cet e-mail : personne ne peut se connecter sans ce code.
                    """
            }
        };
        message.From.Add(MailboxAddress.Parse(_settings["From"]!));
        message.To.Add(new MailboxAddress(null, email));

        using var client = new SmtpClient { Timeout = 15_000 };
        await client.ConnectAsync(
            _settings["Host"]!, _settings.GetValue("Port", 587), SecureSocketOptions.StartTls, cancellationToken);
        await client.AuthenticateAsync(_settings["User"] ?? "", _settings["Password"]!, cancellationToken);
        await client.SendAsync(new SmtpSendRequest(message), cancellationToken);
        await client.DisconnectAsync(quit: true, cancellationToken);
    }
}
