using System.Text.Json;
using Noctaris.DTOs.Map;
using Noctaris.DTOs.World;
using Noctaris.GameSystems;
using Noctaris.Helpers;
using Noctaris.Repositories.CampaignRepo;

namespace Noctaris.Services.CharacterService
{
    /// <summary>
    /// What players get of a GM's character (one that belongs to no player): its hidden name replaced, and
    /// never its sheet, only the few numbers their screen shows (<see cref="PublicSheetDto"/>).
    /// A player's character is the same for everyone. "Of" methods return null when nothing is hidden.
    /// </summary>
    public sealed class PlayersViews
    {
        private readonly ICampaignRepository _campaigns;
        private readonly GameSystemRegistry _systems;

        public PlayersViews(ICampaignRepository campaigns, GameSystemRegistry systems)
        {
            _campaigns = campaigns;
            _systems = systems;
        }

        /// <summary>How a campaign reads a sheet, and what it lets the players see of it.</summary>
        private sealed record Rules(IGameSystem? System, string? Config, bool ShowDefense)
        {
            public PublicSheetDto Read(string? sheet, bool isBoss)
            {
                var view = new PublicSheetDto();
                if (System == null) return view;
                try
                {
                    // A sheet never saved still has the game system's Defense and HP (what the GM's screen counts with).
                    if (string.IsNullOrWhiteSpace(sheet)) sheet = System.DefaultSheet();
                    if (ShowDefense) view.Defense = System.GetDefense(sheet);
                    if (isBoss)
                    {
                        var (current, max) = System.GetHp(sheet, Config);
                        if (max > 0) view.HpPercent = (int)Math.Clamp(Math.Round(100.0 * current / max, MidpointRounding.AwayFromZero), 0, 100);
                    }
                }
                catch (JsonException) { /* unreadable sheet: nothing to show, and nothing sent */ }
                return view;
            }
        }

        private async Task<Rules> RulesAsync(Guid campaignId)
        {
            var (key, config, settings) = await _campaigns.GetSheetRulesAsync(campaignId);
            return new Rules(key != null && _systems.Has(key) ? _systems.Get(key) : null, config,
                CampaignSettingsHelper.Parse(settings).Combat.ShowDefenseToPlayers);
        }

        private static string NameOf(string name, bool hidden) => hidden ? HiddenNames.Mask : name;

        private static CharacterDto View(CharacterDto c, Rules rules)
            => c.ForPlayers(NameOf(c.Name, c.HideNameForPlayers), rules.Read(c.SheetData, c.IsBoss));

        private static TokenDto View(TokenDto t, CharacterTokenDto c, Rules rules)
            => t.ForPlayers(c.ForPlayers(NameOf(c.Name, c.HideNameForPlayers), rules.Read(c.SheetData, c.IsBoss)),
                t.SheetData == null ? null : rules.Read(t.SheetData, c.IsBoss));

        public async Task<CharacterDto?> OfAsync(Guid campaignId, CharacterDto c)
            => c.Owner != null ? null : View(c, await RulesAsync(campaignId));

        public async Task<TokenDto?> OfAsync(Guid campaignId, TokenDto t)
            => t.Character is not { Owner: null } c ? null : View(t, c, await RulesAsync(campaignId));

        /// <summary>Players' view of a token's own sheet; null = no own sheet, its character's applies.</summary>
        public async Task<PublicSheetDto?> OfSheetAsync(Guid campaignId, string? tokenSheet, bool isBoss)
            => tokenSheet == null ? null : (await RulesAsync(campaignId)).Read(tokenSheet, isBoss);

        public async Task<List<CharacterDto>> ForViewerAsync(Guid campaignId, IEnumerable<CharacterDto> characters, bool isGameMaster)
        {
            var list = characters.ToList();
            if (isGameMaster || list.All(c => c.Owner != null)) return list;
            var rules = await RulesAsync(campaignId);
            return list.Select(c => c.Owner != null ? c : View(c, rules)).ToList();
        }

        public async Task<List<TokenDto>> ForViewerAsync(Guid campaignId, IEnumerable<TokenDto> tokens, bool isGameMaster)
        {
            var list = tokens.ToList();
            if (isGameMaster || list.All(t => t.Character is not { Owner: null })) return list;
            var rules = await RulesAsync(campaignId);
            return list.Select(t => t.Character is { Owner: null } c ? View(t, c, rules) : t).ToList();
        }

        /// <summary>Characters shown outside a campaign (a world's lore): no sheet at all, players' ones included.</summary>
        public static List<CharacterDto> WithoutSheets(IEnumerable<CharacterDto> characters)
            => characters.Select(c => c.ForPlayers(NameOf(c.Name, HiddenNames.Hides(c.HideNameForPlayers, c.Owner != null)), new PublicSheetDto())).ToList();
    }
}
