using System.Text.Json;
using Noctaris.DTOs.World;

namespace Noctaris.Helpers
{
    public static class CampaignSettingsHelper
    {
        private static readonly CampaignSettingsDto _defaults = new();

        public static CampaignSettingsDto Parse(string? settingsJson)
        {
            if (string.IsNullOrWhiteSpace(settingsJson)) return _defaults;
            try { return JsonSerializer.Deserialize<CampaignSettingsDto>(settingsJson) ?? _defaults; }
            catch { return _defaults; }
        }
    }
}
