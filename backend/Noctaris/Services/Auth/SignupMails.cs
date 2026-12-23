using Noctaris.Helpers;

namespace Noctaris.Services.Auth
{
    /// <summary>Texts of the open registration mails, in the visitor's language.</summary>
    internal static class SignupMails
    {
        public const string Template = "Notice";

        public static string NewSubject(bool english) => english ? $"Create your {AppInfo.Name} account" : $"Créez votre compte {AppInfo.Name}";
        public static string KnownSubject(bool english) => english ? $"You already have a {AppInfo.Name} account" : $"Vous avez déjà un compte {AppInfo.Name}";

        public static Dictionary<string, string> New(bool english, string link, int hours) => english
            ? Build("en", NewSubject(true), "Your address is confirmed by this link: open it to choose your username and password.", $"This link expires in {hours} hours.", "Create my account", link, true)
            : Build("fr", NewSubject(false), "Ce lien confirme votre adresse : ouvrez-le pour choisir votre pseudo et votre mot de passe.", $"Ce lien expire dans {hours} heures.", "Créer mon compte", link, false);

        public static Dictionary<string, string> Known(bool english, string link) => english
            ? Build("en", KnownSubject(true), "Someone asked to create an account with your address, but it already has one.", "Forgotten password? The sign-in page sends you a link to change it.", "Sign in", link, true)
            : Build("fr", KnownSubject(false), "Quelqu'un a demandé à créer un compte avec votre adresse, mais elle en a déjà un.", "Mot de passe oublié ? La page de connexion envoie un lien pour le changer.", "Se connecter", link, false);

        private static Dictionary<string, string> Build(string lang, string title, string text, string detail, string button, string link, bool english) => new()
        {
            ["{{lang}}"] = lang,
            ["{{title}}"] = title,
            ["{{text}}"] = text,
            ["{{detail}}"] = detail,
            ["{{button}}"] = button,
            ["{{link}}"] = System.Net.WebUtility.HtmlEncode(link),
            ["{{fallback}}"] = english ? "If the button does not work:" : "Si le bouton ne fonctionne pas :",
            ["{{ignore}}"] = english ? "You did not ask for this? Ignore this mail, nothing will change." : "Vous n'avez rien demandé ? Ignorez ce mail, rien ne changera.",
        };
    }
}
