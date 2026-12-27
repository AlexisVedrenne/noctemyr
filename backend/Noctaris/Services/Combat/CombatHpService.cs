using Noctaris.DTOs.Combat;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.GameSystems;
using Noctaris.Helpers;
using Noctaris.Mappers;
using Noctaris.Repositories.CampaignRepo;
using Noctaris.Repositories.CharacterRepo;
using Noctaris.Repositories.CombatRepo;
using Noctaris.Repositories.TokenRepo;
using Noctaris.Services.Access;
using Noctaris.Services.CharacterService;
using Noctaris.Services.ChatService;
using Noctaris.Services.Realtime;

namespace Noctaris.Services.Combat
{
    /// <summary>Damage and healing during a fight.</summary>
    public interface ICombatHpService
    {
        /// <summary>
        /// Damage / heal on participants (HP clamped to 0..max, written to the sheet when the participant has one)
        /// and a chat log line, in the language of whoever acts. GM: any participant; player: participants of their own characters.
        /// </summary>
        Task<CombatSessionDto> ApplyHpAsync(Guid campaignId, Guid sessionId, Guid requestingUserId, string userPseudo, ApplyCombatHpDto dto, string clientId, bool english);
    }

    public class CombatHpService : ICombatHpService
    {
        private readonly ICombatRepository _repo;
        private readonly IRealtimeNotifier _realtime;
        private readonly ICharacterRepository _characters;
        private readonly ITokenRepository _tokens;
        private readonly ICampaignAccessService _access;
        private readonly ICampaignRepository _campaigns;
        private readonly ICharacterSheetService _characterSheets;
        private readonly IChatService _chat;
        private readonly GameSystemRegistry _gameSystems;
        private readonly CombatSheetReader _sheets;
        private readonly CombatHpVisibility _hpVisibility;

        public CombatHpService(ICombatRepository repo, IRealtimeNotifier realtime, ICharacterRepository characters, ITokenRepository tokens, ICampaignAccessService access, ICampaignRepository campaigns, ICharacterSheetService characterSheets, IChatService chat, GameSystemRegistry gameSystems, CombatSheetReader sheets, CombatHpVisibility hpVisibility)
        {
            _repo = repo;
            _realtime = realtime;
            _characters = characters;
            _tokens = tokens;
            _access = access;
            _campaigns = campaigns;
            _characterSheets = characterSheets;
            _chat = chat;
            _gameSystems = gameSystems;
            _sheets = sheets;
            _hpVisibility = hpVisibility;
        }

        public async Task<CombatSessionDto> ApplyHpAsync(Guid campaignId, Guid sessionId, Guid requestingUserId, string userPseudo, ApplyCombatHpDto dto, string clientId, bool english)
        {
            var session = await _repo.FetchByIdAsync(sessionId);
            if (session is null || session.CampaignId != campaignId)
                throw new AppException("Session de combat introuvable.", 404);
            await _access.EnsureMemberAsync(campaignId, requestingUserId);
            if (session.Status != CombatStatus.Active)
                throw new AppException("La session de combat n'est plus active.", 409);

            var heal = dto.Kind switch
            {
                "heal" => true,
                "damage" => false,
                _ => throw new AppException("Type invalide : \"damage\" ou \"heal\".", 400),
            };
            if (dto.Amount < 1 || dto.Amount > 100000)
                throw new AppException("Le montant doit être compris entre 1 et 100000.", 400);

            var ids = (dto.ParticipantIds ?? new List<Guid>()).Distinct().ToList();
            var byId = session.Participants.ToDictionary(p => p.Id);
            if (ids.Count == 0 || !ids.All(byId.ContainsKey))
                throw new AppException("Participant introuvable dans ce combat.", 400);
            var targets = ids.Select(id => byId[id]).ToList();

            // Player: only participants of their own characters (status rules included).
            if (!await _access.IsGameMasterAsync(campaignId, requestingUserId))
            {
                foreach (var p in targets)
                {
                    if (p.CharacterId is not Guid characterId)
                        throw new AppException("Seul le MJ peut modifier les PV de ce participant.", 403);
                    await _access.EnsureCanControlCharacterAsync(characterId, requestingUserId, PlayerActionScope.Character, campaignId);
                }
            }

            var campaign = await _campaigns.FetchCampaignByIdAsync(campaignId)
                ?? throw new AppException("Campagne introuvable.", 404);
            var gameSystem = _gameSystems.Get(campaign.GameSystemKey);
            var delta = heal ? dto.Amount : -dto.Amount;
            var lines = new List<string>();

            foreach (var p in targets)
            {
                var before = p.CurrentHp;

                // HP live in the sheet when the participant has a token with one (as the front reads them).
                Token? token = p.TokenId is Guid tokenId ? await _tokens.FetchTokenByIdAsync(tokenId) : null;
                Character? character = token?.Character != null ? await _characters.FetchCharacterByIdAsync(token.Character.Id) : null;
                var sheet = character == null ? null : await _sheets.SheetOfAsync(token!, character, campaignId);
                // A sheet never saved still has the game system's HP (what the sheet shows).
                if (character != null && string.IsNullOrWhiteSpace(sheet)) sheet = gameSystem.DefaultSheet();

                if (character != null && !string.IsNullOrWhiteSpace(sheet))
                {
                    var hp = gameSystem.GetHp(sheet, campaign.GameSystemConfig);
                    before = hp.Current;
                    // A system with its own damage rule (5E: Temporary Hit Points first) gives its patch.
                    var patch = gameSystem.HpChangePatch(sheet, dto.Amount, heal) ?? gameSystem.GetHpPatch(Math.Clamp(hp.Current + delta, 0, hp.Max));
                    var res = await _characterSheets.ApplySheetPatchAsync(character, token, campaignId, campaign.GameSystemKey, campaign.GameSystemConfig,
                        patch, clientId);
                    (p.CurrentHp, p.MaxHp) = gameSystem.GetHp(res.SheetData, campaign.GameSystemConfig);
                }
                else
                {
                    p.CurrentHp = Math.Clamp(p.CurrentHp + delta, 0, p.MaxHp > 0 ? p.MaxHp : int.MaxValue);
                }
                p.UpdatedAt = DateTime.UtcNow;
                lines.Add($"{p.Name} ({before} → {p.CurrentHp})");
            }

            var updated = await _repo.UpdateAsync(session);
            var result = updated.ToCombatSessionDto();
            var settings = CampaignSettingsHelper.Parse(campaign.SettingsJson);
            var hidden = !settings.Combat.ShowHpToPlayers;
            await _realtime.BroadcastCombatSessionUpdated(campaignId, result, clientId, await _hpVisibility.PlayersViewAsync(updated, result, hidden));

            // Hidden HP (campaign setting or participant flag) or name: the log goes to the GMs and the author only.
            var gmOnly = hidden || targets.Any(p => !p.HpVisible) || (await _hpVisibility.HiddenNamesAsync(campaignId, targets)).Count > 0;
            var what = (heal, english) switch
            {
                (true, true) => $"{dto.Amount} HP healed: ",
                (false, true) => $"{dto.Amount} damage: ",
                (true, false) => $"{dto.Amount} PV soignés : ",
                (false, false) => $"{dto.Amount} dégâts : ",
            };
            await _chat.PostCombatLogAsync(campaignId, requestingUserId, userPseudo, what + string.Join(", ", lines), gmOnly, clientId);

            return await _hpVisibility.ForViewerAsync(campaignId, updated, result, hidden, requestingUserId);
        }
    }
}
