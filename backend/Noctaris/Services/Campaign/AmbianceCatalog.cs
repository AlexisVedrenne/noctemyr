using Noctaris.Exceptions;

namespace Noctaris.Services.CampaignService
{
    /// <summary>
    /// Keys of the campaign ambiances (animated scenery + music). The scenes and the music
    /// live in the front (src/ambiances/catalog.ts, same list); the server only refuses
    /// unknown keys. Null = the ambiance preselected by the campaign's game system.
    /// </summary>
    public static class AmbianceCatalog
    {
        public static readonly IReadOnlySet<string> Keys = new HashSet<string>
        {
            "cendres", "marees", "neant", "sanctuaire", "ruines", "taverne", "crypte", "cite",
        };

        /// <summary>Null or blank = null; a known key as is; anything else = 400.</summary>
        public static string? Validate(string? key)
        {
            if (string.IsNullOrWhiteSpace(key)) return null;
            var k = key.Trim();
            return Keys.Contains(k) ? k : throw new AppException("Ambiance inconnue.", 400);
        }
    }
}
