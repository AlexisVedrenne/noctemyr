using System.Text.RegularExpressions;

namespace Noctaris.Localization
{
    /// <summary>
    /// User-facing server messages are written in French (the default language). When the client asks
    /// for English (Accept-Language, sent by the frontend from the user's language), they are translated
    /// here, in one place: error messages (GlobalExceptionHandler) and { message } bodies
    /// (LocalizedMessageFilter). A message missing from the table is sent as is:
    /// scripts/check-translations.mjs finds them.
    /// </summary>
    public static class MessageTranslator
    {
        public static bool WantsEnglish(HttpRequest request) =>
            request.Headers.AcceptLanguage.ToString().TrimStart().StartsWith("en", StringComparison.OrdinalIgnoreCase);

        public static string Translate(string message, HttpRequest request) =>
            WantsEnglish(request) ? ToEnglish(message) : message;

        public static string ToEnglish(string message)
        {
            if (EnglishMessages.Exact.TryGetValue(message, out var en)) return en;
            foreach (var (pattern, template) in Templates)
            {
                var m = pattern.Match(message);
                if (!m.Success) continue;
                var values = m.Groups.Cast<Group>().Skip(1).Select(g => (object)g.Value).ToArray();
                return string.Format(template, values);
            }
            return message;
        }

        // Messages built with values: French pattern -> English with {0}, {1}...
        private static readonly (Regex, string)[] Templates =
        [
            (new Regex(@"^La somme des statistiques ne peut pas dépasser (\d+) \(actuel : (\d+)\)\.$"),
                "The stats cannot add up to more than {0} (currently {1})."),
            (new Regex(@"^Rôle invalide : (.+)\.$"), "Invalid role: {0}."),
            (new Regex(@"^Statut invalide : (.+)\.$"), "Invalid status: {0}."),
            (new Regex(@"^Système de jeu inconnu : (.+)$"), "Unknown game system: {0}"),
            (new Regex(@"^Personnage (.+) introuvable\.$"), "Character {0} not found."),
            (new Regex(@"^Le niveau (.+) existe déjà sur cette carte \((.*)\)\.$"), "Level {0} already exists on this map ({1})."),
            (new Regex(@"^Plus assez d'espace : cet envoi demande (\d+) Mo, il vous reste (\d+) Mo sur (\d+) Mo\. Supprimez des fichiers dans votre profil, onglet Stockage\.$"),
                "Not enough space: this upload needs {0} MB, you have {1} MB left out of {2} MB. Delete some files in your profile, Storage tab."),
            (new Regex(@"^Formule invalide : (.+)\. Format attendu : 2d6\+3$", RegexOptions.Singleline), "Invalid formula: {0}. Expected format: 2d6+3"),
            (new Regex(@"^Portail '(.*)' : stage cible absent de l'export \(portail cross-map ignoré\)\.$"),
                "Portal '{0}': its target level is not in the export (portal to another map skipped)."),
            (new Regex(@"^Version d'export '(.+)' incompatible \(attendu: 1\.0\)\.$"), "Export version '{0}' is not supported (expected 1.0)."),
        ];
    }
}
