using Noctaris.Helpers;
using Noctaris.Services.Email;

namespace Noctaris.Services.Auth
{
    /// <summary>Every mail the instance sends, in French and in English.</summary>
    internal static class AccountMails
    {
        /// <summary>Open registration, new address: confirms it and leads to the account.</summary>
        public static MailContent Signup(bool english, string link, int hours) => english
            ? new MailContent
            {
                English = true, Link = link, Eyebrow = "Your account", Button = "Create my account",
                Subject = $"Create your {AppInfo.Name} account",
                Title = "One step left before the adventure",
                Text = "This link confirms your address: open it to choose your username and password.",
                Detail = $"The link works for {Duration(true, hours)}.",
                Ignore = "You did not ask for this? Ignore this mail, nothing will change.",
            }
            : new MailContent
            {
                English = false, Link = link, Eyebrow = "Votre compte", Button = "Créer mon compte",
                Subject = $"Créez votre compte {AppInfo.Name}",
                Title = "Plus qu'une étape avant l'aventure",
                Text = "Ce lien confirme votre adresse\u00a0: ouvrez-le pour choisir votre pseudo et votre mot de passe.",
                Detail = $"Le lien fonctionne pendant {Duration(false, hours)}.",
                Ignore = "Vous n'avez rien demandé\u00a0? Ignorez ce mail, rien ne changera.",
            };

        /// <summary>Open registration, address already taken: only its owner learns it.</summary>
        public static MailContent AlreadyRegistered(bool english, string link) => english
            ? new MailContent
            {
                English = true, Link = link, Eyebrow = "Your account", Button = "Sign in",
                Subject = $"You already have a {AppInfo.Name} account",
                Title = "You already have an account",
                Text = "Someone asked to create an account with your address, but it already has one.",
                Detail = "Forgotten password? The sign-in page sends you a link to change it.",
                Ignore = "You did not ask for this? Ignore this mail, nothing will change.",
            }
            : new MailContent
            {
                English = false, Link = link, Eyebrow = "Votre compte", Button = "Se connecter",
                Subject = $"Vous avez déjà un compte {AppInfo.Name}",
                Title = "Vous avez déjà un compte",
                Text = "Quelqu'un a demandé à créer un compte avec votre adresse, mais elle en a déjà un.",
                Detail = "Mot de passe oublié\u00a0? La page de connexion envoie un lien pour le changer.",
                Ignore = "Vous n'avez rien demandé\u00a0? Ignorez ce mail, rien ne changera.",
            };

        /// <summary>Sent by an administrator, whose language it takes: the one of the guest is not known.</summary>
        public static MailContent Invitation(bool english, string link, int hours) => english
            ? new MailContent
            {
                English = true, Link = link, Eyebrow = "Invitation", Button = "Create my account",
                Subject = $"Your invitation to {AppInfo.Name}",
                Title = "A seat is waiting for you",
                Text = $"You are invited to {AppInfo.Name}, a virtual tabletop for role-playing games. Create your account to join in.",
                Detail = $"The invitation works for {Duration(true, hours)}.",
                Ignore = "You were not expecting this invitation? Ignore this mail, no account will be created.",
            }
            : new MailContent
            {
                English = false, Link = link, Eyebrow = "Invitation", Button = "Créer mon compte",
                Subject = $"Votre invitation sur {AppInfo.Name}",
                Title = "Une place vous attend à la table",
                Text = $"On vous invite sur {AppInfo.Name}, une table virtuelle de jeu de rôle. Créez votre compte pour rejoindre l'aventure.",
                Detail = $"L'invitation fonctionne pendant {Duration(false, hours)}.",
                Ignore = "Vous n'attendiez pas cette invitation\u00a0? Ignorez ce mail, aucun compte ne sera créé.",
            };

        public static MailContent PasswordReset(bool english, string pseudo, string link, int hours) => english
            ? new MailContent
            {
                English = true, Link = link, Eyebrow = "Your account", Button = "Choose a new password",
                Subject = $"Your {AppInfo.Name} password",
                Title = "Choose a new password",
                Text = $"Hello {pseudo}, you asked to change your password. This link lets you choose a new one.",
                Detail = $"The link works once, for {Duration(true, hours)}.",
                Ignore = "You did not ask for this? Ignore this mail, your password stays the same.",
            }
            : new MailContent
            {
                English = false, Link = link, Eyebrow = "Votre compte", Button = "Choisir un nouveau mot de passe",
                Subject = $"Votre mot de passe {AppInfo.Name}",
                Title = "Choisissez un nouveau mot de passe",
                Text = $"Bonjour {pseudo}, vous avez demandé à changer votre mot de passe. Ce lien vous permet d'en choisir un nouveau.",
                Detail = $"Le lien sert une seule fois, pendant {Duration(false, hours)}.",
                Ignore = "Vous n'avez rien demandé\u00a0? Ignorez ce mail, votre mot de passe ne change pas.",
            };

        /// <summary>"1 hour", "24 hours", "7 days": whole days from two days up.</summary>
        private static string Duration(bool english, int hours)
        {
            var days = hours >= 48 && hours % 24 == 0;
            var count = days ? hours / 24 : hours;
            var unit = english ? (days ? "day" : "hour") : (days ? "jour" : "heure");
            return $"{count}\u00a0{unit}{(count > 1 ? "s" : "")}";
        }
    }
}
