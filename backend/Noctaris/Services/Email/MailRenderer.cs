using System.Text.Encodings.Web;
using System.Text.RegularExpressions;
using System.Text.Unicode;
using MimeKit;
using Noctaris.Helpers;

namespace Noctaris.Services.Email
{
    /// <summary>Puts the texts of a mail in the template, with a plain text version for the mail apps that ask for it.</summary>
    internal static partial class MailRenderer
    {
        private const string HeaderId = "header@mail"; // the "cid:" of Mail.mjml
        private static readonly string Folder = Path.Combine(AppContext.BaseDirectory, "Services", "Email", "EmailTemplates", "Html");
        private static readonly Lazy<string> Template = new(() => File.ReadAllText(Path.Combine(Folder, "Mail.html")));
        private static readonly Lazy<byte[]> Header = new(() => File.ReadAllBytes(Path.Combine(Folder, "header.jpg")));
        // Accents stay readable in the source of the mail; what HTML reads as code does not.
        private static readonly HtmlEncoder Encoder = HtmlEncoder.Create(UnicodeRanges.All);

        [GeneratedRegex(@"\{\{(\w+)\}\}")]
        private static partial Regex Placeholder();

        public static MimeEntity Render(MailContent mail)
        {
            var fallback = mail.English ? "If the button does not work, open this link:" : "Si le bouton ne fonctionne pas, ouvrez ce lien\u00a0:";
            var site = Uri.TryCreate(mail.Link, UriKind.Absolute, out var uri) ? uri.Authority : string.Empty;
            var values = new Dictionary<string, string>
            {
                ["lang"] = mail.English ? "en" : "fr",
                ["app"] = AppInfo.Name,
                ["eyebrow"] = mail.Eyebrow,
                ["title"] = mail.Title,
                ["text"] = mail.Text,
                ["detail"] = mail.Detail,
                ["button"] = mail.Button,
                ["link"] = mail.Link,
                ["fallback"] = fallback,
                ["ignore"] = mail.Ignore,
                ["site"] = site,
            };

            var body = new BodyBuilder
            {
                // One pass: a username that looks like a placeholder is not replaced in turn.
                HtmlBody = Placeholder().Replace(Template.Value, m => Encoder.Encode(values[m.Groups[1].Value])),
                TextBody = string.Join("\n\n", mail.Title, mail.Text, $"{mail.Button}{(mail.English ? ":" : "\u00a0:")}\n{mail.Link}", mail.Detail, mail.Ignore, $"{AppInfo.Name} · {site}"),
            };
            // Inside the mail rather than on the web: shown at once, and nobody learns when it is opened.
            var header = body.LinkedResources.Add("header.jpg", Header.Value, new ContentType("image", "jpeg"));
            header.ContentId = HeaderId;
            return body.ToMessageBody();
        }
    }
}
