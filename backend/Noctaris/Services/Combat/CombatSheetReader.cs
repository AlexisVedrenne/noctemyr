using Noctaris.Entities;
using Noctaris.Services.CharacterService;

namespace Noctaris.Services.Combat
{
    /// <summary>Finds the sheet a fighting token reads.</summary>
    public sealed class CombatSheetReader
    {
        private readonly ICharacterViewResolver _views;

        public CombatSheetReader(ICharacterViewResolver views)
        {
            _views = views;
        }

        /// <summary>Sheet the token reads: its own one for an unlinked character, else the character's
        /// (in the version the combat's campaign uses: a shared character with the sync off has its copy).</summary>
        public async Task<string?> SheetOfAsync(Token token, Character? character, Guid campaignId)
        {
            if (character == null) return null;
            var v = (await _views.ForCampaignAsync(character, campaignId)).Fields;
            return (v.TokensShareSheet ? null : token.SheetData) ?? v.SheetData;
        }
    }
}
