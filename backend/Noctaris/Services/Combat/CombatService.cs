using AutoMapper;
using Noctaris.DTOs.Combat;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.GameSystems;
using Noctaris.Helpers;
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
    public class CombatService : ICombatService
    {
        private readonly ICombatRepository _repo;
        private readonly IMapper _mapper;
        private readonly IRealtimeNotifier _realtime;
        private readonly ICharacterRepository _characters;
        private readonly ITokenRepository _tokens;
        private readonly ICampaignAccessService _access;
        private readonly ICampaignRepository _campaigns;
        private readonly ICharacterService _characterService;
        private readonly IChatService _chat;
        private readonly GameSystemRegistry _gameSystems;

        public CombatService(ICombatRepository repo, IMapper mapper, IRealtimeNotifier realtime,
            ICharacterRepository characters, ITokenRepository tokens, ICampaignAccessService access,
            ICampaignRepository campaigns, ICharacterService characterService, IChatService chat, GameSystemRegistry gameSystems)
        {
            _repo = repo;
            _mapper = mapper;
            _realtime = realtime;
            _characters = characters;
            _tokens = tokens;
            _access = access;
            _campaigns = campaigns;
            _characterService = characterService;
            _chat = chat;
            _gameSystems = gameSystems;
        }

        /// <summary>
        /// Loads a session of <paramref name="campaignId"/> (404 for a session of another campaign,
        /// so the campaign checked by the caller is the one actually changed) and checks the user is its GM.
        /// </summary>
        private async Task<CombatSession> LoadSessionAsGmAsync(Guid campaignId, Guid sessionId, Guid userId, bool mustBeActive = true)
        {
            var session = await _repo.FetchByIdAsync(sessionId);
            if (session is null || session.CampaignId != campaignId)
                throw new AppException("Session de combat introuvable.", 404);

            await _access.EnsureGameMasterAsync(campaignId, userId);

            if (mustBeActive && session.Status != CombatStatus.Active)
                throw new AppException("La session de combat n'est plus active.", 409);
            return session;
        }

        public async Task<CombatSessionDto?> GetActiveSessionAsync(Guid campaignId)
        {
            var session = await _repo.FetchActiveByCampaignIdAsync(campaignId);
            return session is null ? null : _mapper.Map<CombatSessionDto>(session);
        }

        public async Task<CombatSessionDto> StartSessionAsync(Guid campaignId, Guid requestingUserId, CreateCombatSessionDto dto, string clientId)
        {
            await _access.EnsureGameMasterAsync(campaignId, requestingUserId);

            if (dto.MapStageId is Guid stageId && await _access.GetCampaignIdForStageAsync(stageId) != campaignId)
                throw new AppException("Scène introuvable dans cette campagne.", 400);

            var existing = await _repo.FetchActiveByCampaignIdAsync(campaignId);
            if (existing != null)
                throw new AppException("Un combat est déjà en cours pour cette campagne.", 409);

            var session = new CombatSession
            {
                Id = Guid.NewGuid(),
                CampaignId = campaignId,
                MapStageId = dto.MapStageId,
                Status = CombatStatus.Active,
                CurrentTurnIndex = 0,
                RoundNumber = 1,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
            };

            var created = await _repo.CreateAsync(session);
            var result = _mapper.Map<CombatSessionDto>(created);
            await _realtime.BroadcastCombatStarted(campaignId, result, clientId);
            return result;
        }

        public async Task EndSessionAsync(Guid campaignId, Guid sessionId, Guid requestingUserId, string clientId)
        {
            var session = await LoadSessionAsGmAsync(campaignId, sessionId, requestingUserId, mustBeActive: false);

            session.Status = CombatStatus.Ended;
            await _repo.UpdateAsync(session);
            await _realtime.BroadcastCombatEnded(session.CampaignId, sessionId, clientId);
        }

        public async Task<CombatParticipantDto> AddParticipantAsync(Guid campaignId, Guid sessionId, Guid requestingUserId, AddCombatParticipantDto dto, string clientId)
        {
            var session = await LoadSessionAsGmAsync(campaignId, sessionId, requestingUserId);

            if (dto.CharacterId is Guid characterId
                && !await _characters.ExistsInCampaignAsync(characterId, campaignId))
                throw new AppException("Personnage introuvable dans cette campagne.", 400);

            var maxOrder = session.Participants.Any()
                ? session.Participants.Max(p => p.Order)
                : -1;

            var participant = new CombatParticipant
            {
                Id = Guid.NewGuid(),
                CombatSessionId = sessionId,
                CharacterId = dto.CharacterId,
                Name = dto.Name,
                Initiative = dto.Initiative,
                CurrentHp = dto.CurrentHp,
                MaxHp = dto.MaxHp,
                HpVisible = dto.HpVisible,
                Order = maxOrder + 1,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
            };

            var created = await _repo.AddParticipantAsync(participant);
            var result = _mapper.Map<CombatParticipantDto>(created);
            await _realtime.BroadcastCombatParticipantAdded(session.CampaignId, result, clientId);
            return result;
        }

        public async Task<CombatParticipantDto> UpdateParticipantAsync(Guid campaignId, Guid sessionId, Guid participantId, Guid requestingUserId, UpdateCombatParticipantDto dto, string clientId)
        {
            var session = await LoadSessionAsGmAsync(campaignId, sessionId, requestingUserId);

            var participant = await _repo.FetchParticipantByIdAsync(participantId)
                ?? throw new AppException("Participant introuvable.", 404);

            if (participant.CombatSessionId != sessionId)
                throw new AppException("Ce participant n'appartient pas à cette session.", 400);

            if (dto.Name != null) participant.Name = dto.Name;
            if (dto.Initiative.HasValue) participant.Initiative = dto.Initiative.Value;
            if (dto.CurrentHp.HasValue) participant.CurrentHp = dto.CurrentHp.Value;
            if (dto.MaxHp.HasValue) participant.MaxHp = dto.MaxHp.Value;
            if (dto.HpVisible.HasValue) participant.HpVisible = dto.HpVisible.Value;
            if (dto.Order.HasValue) participant.Order = dto.Order.Value;

            var updated = await _repo.UpdateParticipantAsync(participant);
            var result = _mapper.Map<CombatParticipantDto>(updated);
            await _realtime.BroadcastCombatParticipantUpdated(session.CampaignId, result, clientId);
            return result;
        }

        public async Task RemoveParticipantAsync(Guid campaignId, Guid sessionId, Guid participantId, Guid requestingUserId, string clientId)
        {
            var session = await LoadSessionAsGmAsync(campaignId, sessionId, requestingUserId);

            var participant = await _repo.FetchParticipantByIdAsync(participantId)
                ?? throw new AppException("Participant introuvable.", 404);

            if (participant.CombatSessionId != sessionId)
                throw new AppException("Ce participant n'appartient pas à cette session.", 400);

            await _repo.DeleteParticipantAsync(participantId);
            await _realtime.BroadcastCombatParticipantRemoved(session.CampaignId, participantId, clientId);
        }

        public async Task<CombatSessionDto> JoinWithTokenAsync(Guid campaignId, Guid sessionId, Guid requestingUserId, JoinCombatDto dto, string clientId)
        {
            var session = await _repo.FetchByIdAsync(sessionId);
            if (session is null || session.CampaignId != campaignId)
                throw new AppException("Session de combat introuvable.", 404);

            if (session.Status != CombatStatus.Active)
                throw new AppException("La session de combat n'est plus active.", 409);

            // The token must be on a map of this campaign: no pulling a token (and its name) from elsewhere.
            var token = await _tokens.FetchTokenInCampaignAsync(dto.TokenId, campaignId)
                ?? throw new AppException("Token introuvable.", 404);

            // GM, or member owning the token while the campaign is Active.
            await _access.EnsureCanControlTokenAsync(token.Id, requestingUserId);

            if (session.Participants.Any(p => p.TokenId == dto.TokenId))
                throw new AppException("Ce token participe déjà au combat.", 409);

            int insertPos = session.Participants.Count(p => p.Initiative > dto.Initiative);

            // Shift the tracked entities (not raw SQL): the returned / broadcast session must carry
            // the new orders, a raw UPDATE left the loaded participants with stale, duplicated ones.
            foreach (var other in session.Participants.Where(p => p.Order >= insertPos))
                other.Order++;

            if (session.Participants.Count > 0 && session.CurrentTurnIndex >= insertPos)
                session.CurrentTurnIndex++;

            await _repo.JoinAsync(session, new CombatParticipant
            {
                Id = Guid.NewGuid(),
                CombatSessionId = sessionId,
                TokenId = dto.TokenId,
                CharacterId = token.Character?.Id,
                Name = token.Character?.Name ?? "Inconnu",
                Initiative = dto.Initiative,
                CurrentHp = 0,
                MaxHp = 0,
                HpVisible = true,
                Order = insertPos,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
            });

            var updatedSession = _mapper.Map<CombatSessionDto>(session);
            await _realtime.BroadcastCombatSessionUpdated(session.CampaignId, updatedSession, clientId);
            return updatedSession;
        }

        public async Task<CombatSessionDto> ReorderParticipantsAsync(Guid campaignId, Guid sessionId, Guid requestingUserId, ReorderCombatParticipantsDto dto, string clientId)
        {
            var session = await LoadSessionAsGmAsync(campaignId, sessionId, requestingUserId);

            var ids = dto.ParticipantIds ?? new List<Guid>();
            var byId = session.Participants.ToDictionary(p => p.Id);
            if (ids.Count != byId.Count || ids.Distinct().Count() != ids.Count || !ids.All(byId.ContainsKey))
                throw new AppException("La liste doit contenir chaque participant du combat une seule fois.", 400);

            // Whoever is playing keeps the turn: the index follows them to their new place.
            var current = session.Participants.OrderBy(p => p.Order).ElementAtOrDefault(session.CurrentTurnIndex);

            for (var i = 0; i < ids.Count; i++)
                byId[ids[i]].Order = i;
            if (current != null)
                session.CurrentTurnIndex = ids.IndexOf(current.Id);
            session.UpdatedAt = DateTime.UtcNow;

            var updated = await _repo.UpdateAsync(session);
            var result = _mapper.Map<CombatSessionDto>(updated);
            await _realtime.BroadcastCombatSessionUpdated(session.CampaignId, result, clientId);
            return result;
        }

        public async Task<CombatSessionDto> ApplyHpAsync(Guid campaignId, Guid sessionId, Guid requestingUserId, string userPseudo, ApplyCombatHpDto dto, string clientId)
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
                    await _access.EnsureCanControlCharacterAsync(characterId, requestingUserId, PlayerActionScope.Character);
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
                var sheet = character == null ? null : (character.TokensShareSheet ? null : token!.SheetData) ?? character.SheetData;

                if (character != null && !string.IsNullOrWhiteSpace(sheet))
                {
                    var hp = gameSystem.GetHp(sheet);
                    before = hp.Current;
                    var res = await _characterService.ApplySheetPatchAsync(character, token, campaignId, campaign.GameSystemKey,
                        gameSystem.GetHpPatch(Math.Clamp(hp.Current + delta, 0, hp.Max)), clientId);
                    (p.CurrentHp, p.MaxHp) = gameSystem.GetHp(res.SheetData);
                }
                else
                {
                    p.CurrentHp = Math.Clamp(p.CurrentHp + delta, 0, p.MaxHp > 0 ? p.MaxHp : int.MaxValue);
                }
                p.UpdatedAt = DateTime.UtcNow;
                lines.Add($"{p.Name} ({before} → {p.CurrentHp})");
            }

            var updated = await _repo.UpdateAsync(session);
            var result = _mapper.Map<CombatSessionDto>(updated);
            await _realtime.BroadcastCombatSessionUpdated(campaignId, result, clientId);

            // Hidden HP (campaign setting or participant flag): the log goes to the GMs and the author only.
            var settings = CampaignSettingsHelper.Parse(campaign.SettingsJson);
            var gmOnly = !settings.Combat.ShowHpToPlayers || targets.Any(p => !p.HpVisible);
            var what = heal ? $"{dto.Amount} PV soignés" : $"{dto.Amount} dégâts";
            await _chat.PostCombatLogAsync(campaignId, requestingUserId, userPseudo, $"{what} : {string.Join(", ", lines)}", gmOnly, clientId);

            return result;
        }

        public async Task<CombatSessionDto> AdvanceTurnAsync(Guid campaignId, Guid sessionId, Guid requestingUserId, string clientId)
        {
            var session = await LoadSessionAsGmAsync(campaignId, sessionId, requestingUserId);

            var participantCount = session.Participants.Count;

            if (participantCount == 0)
                throw new AppException("Aucun participant dans cette session.", 400);

            session.CurrentTurnIndex++;
            if (session.CurrentTurnIndex >= participantCount)
            {
                session.CurrentTurnIndex = 0;
                session.RoundNumber++;
            }

            var updated = await _repo.UpdateAsync(session);
            var result = _mapper.Map<CombatSessionDto>(updated);
            await _realtime.BroadcastCombatTurnAdvanced(session.CampaignId, result, clientId);
            return result;
        }
    }
}
