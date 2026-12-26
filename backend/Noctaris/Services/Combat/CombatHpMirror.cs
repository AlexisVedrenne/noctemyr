using Noctaris.Entities;
using Noctaris.GameSystems;
using Noctaris.Mappers;
using Noctaris.Repositories.CampaignRepo;
using Noctaris.Repositories.CharacterRepo;
using Noctaris.Repositories.CombatRepo;
using Noctaris.Repositories.TokenRepo;
using Noctaris.Services.Realtime;

namespace Noctaris.Services.Combat
{
    /// <summary>
    /// A sheet changed outside the combat panel: the fighters that read it get its HP. The players have
    /// no other source for a GM's character (its sheet never reaches them).
    /// </summary>
    public sealed class CombatHpMirror
    {
        private readonly ICombatRepository _combats;
        private readonly ICharacterRepository _characters;
        private readonly ITokenRepository _tokens;
        private readonly ICampaignRepository _campaigns;
        private readonly GameSystemRegistry _systems;
        private readonly CombatSheetReader _sheets;
        private readonly CombatHpVisibility _visibility;
        private readonly IRealtimeNotifier _realtime;

        public CombatHpMirror(ICombatRepository combats, ICharacterRepository characters, ITokenRepository tokens, ICampaignRepository campaigns,
            GameSystemRegistry systems, CombatSheetReader sheets, CombatHpVisibility visibility, IRealtimeNotifier realtime)
        {
            _combats = combats;
            _characters = characters;
            _tokens = tokens;
            _campaigns = campaigns;
            _systems = systems;
            _sheets = sheets;
            _visibility = visibility;
            _realtime = realtime;
        }

        /// <param name="token">The token whose own sheet changed; null = the character's (in every campaign that fights with it).</param>
        public async Task FollowSheetAsync(Character character, Token? token)
        {
            foreach (var campaignId in await _characters.FetchCampaignIdsAsync(character.Id))
            {
                var session = await _combats.FetchActiveByCampaignIdAsync(campaignId);
                var fighters = session?.Participants
                    .Where(p => p.CharacterId == character.Id && p.TokenId != null && (token == null || p.TokenId == token.Id)).ToList();
                if (fighters is not { Count: > 0 }) continue;

                var (key, config, _) = await _campaigns.GetSheetRulesAsync(campaignId);
                if (key == null || !_systems.Has(key)) continue;
                var system = _systems.Get(key);
                foreach (var p in fighters)
                {
                    var fighting = await _tokens.FetchTokenByIdAsync(p.TokenId!.Value);
                    var sheet = fighting == null ? null : await _sheets.SheetOfAsync(fighting, character, campaignId);
                    if (string.IsNullOrWhiteSpace(sheet)) continue;
                    var (current, max) = system.GetHp(sheet, config);
                    if (p.CurrentHp == current && p.MaxHp == max) continue;
                    (p.CurrentHp, p.MaxHp) = (current, max);
                    var updated = await _combats.UpdateParticipantAsync(p);
                    var dto = updated.ToCombatParticipantDto();
                    // Server-side effect: no origin, so the author's client applies it too.
                    await _realtime.BroadcastCombatParticipantUpdated(campaignId, dto, string.Empty, await _visibility.PlayersViewAsync(campaignId, updated, dto));
                }
            }
        }
    }
}
