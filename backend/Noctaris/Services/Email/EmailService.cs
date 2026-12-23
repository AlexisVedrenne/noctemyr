using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;
using Noctaris.Helpers;

namespace Noctaris.Services.Email
{
    public class EmailService : IEmailService
    {
        private readonly IConfiguration _config;

        public EmailService(IConfiguration config)
        {
            _config = config;
        }

        private string LoadTemplate(string templateName, Dictionary<string, string> datas)
        {
            var path = Path.Combine(
                AppContext.BaseDirectory,
                "Services",
                "Email",
                "EmailTemplates",
                "Html",
                $"{templateName}.html"
            );

            if (!File.Exists(path))
                throw new FileNotFoundException($"Template introuvable: {path}");

            var html = File.ReadAllText(path).Replace("{{app}}", AppInfo.Name);

            foreach (var item in datas)
            {
                html = html.Replace(item.Key, item.Value ?? string.Empty);
            }

            return html;
        }
        public bool IsConfigured => !string.IsNullOrWhiteSpace(_config["Smtp:Host"]);

        public async Task SendAsync(string toEmail, string toName, string subject, string templateName, Dictionary<string, string> datas)
        {
            if (!IsConfigured) throw new InvalidOperationException("No SMTP server configured (Smtp:Host).");
            var smtp = _config.GetSection("Smtp");

            var message = new MimeMessage();
            var fromName = string.IsNullOrWhiteSpace(smtp["FromName"]) ? AppInfo.Name : smtp["FromName"];
            message.From.Add(new MailboxAddress(fromName, smtp["FromAddress"]));
            message.To.Add(new MailboxAddress(toName, toEmail));
            message.Subject = subject;
            message.Body = new TextPart("html") { Text = LoadTemplate(templateName, datas) };

            using var client = new SmtpClient();
            // UseSsl off: a server that starts in clear (port 587, 25), encrypted as soon as it offers to.
            await client.ConnectAsync(smtp["Host"], int.Parse(smtp["Port"]!),
                smtp.GetValue("UseSsl", true) ? SecureSocketOptions.SslOnConnect : SecureSocketOptions.StartTlsWhenAvailable);
            // A relay on the local network may ask for no account.
            if (!string.IsNullOrEmpty(smtp["Username"]))
                await client.AuthenticateAsync(smtp["Username"], smtp["Password"]);
            await client.SendAsync(message);
            await client.DisconnectAsync(true);
        }
    }
}
