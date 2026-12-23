using Noctaris.Mappers;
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
using Noctaris.Services.Realtime;

namespace Noctaris.Services.Combat
{
    public class CombatService : ICombatService
    {
        private readonly ICombatRepository _repo;
        private readonly IRealtimeNotifier _realtime;
        private readonly ICharacterRepository _characters;
        private readonly ITokenRepository _tokens;
        private readonly ICampaignAccessService _access;
        private readonly ICampaignRepository _campaigns;
        private readonly GameSystemRegistry _gameSystems;
        private readonly CombatHpVisibility _hpVisibility;
        private readonly CombatInitiative _initiative;

        public CombatService(ICombatRepository repo, IRealtimeNotifier realtime,
            ICharacterRepository characters, ITokenRepository tokens, ICampaignAccessService access,
            ICampaignRepository campaigns, GameSystemRegistry gameSystems,
            CombatHpVisibility hpVisibility, CombatInitiative initiative)
        {
            _repo = repo;
            _realtime = realtime;
            _characters = characters;
            _tokens = tokens;
            _access = access;
            _campaigns = campaigns;
            _gameSystems = gameSystems;
            _hpVisibility = hpVisibility;
            _initiative = initiative;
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

        public async Task<CombatSessionDto?> GetActiveSessionAsync(Guid campaignId, Guid viewerId)
        {
            var session = await _repo.FetchActiveByCampaignIdAsync(campaignId);
            if (session is null) return null;
            return await _hpVisibility.ForViewerAsync(campaignId, session, session.ToCombatSessionDto(), await _hpVisibility.HpHiddenAsync(campaignId), viewerId);
        }

        public async Task<CombatSessionDto> StartSessionAsync(Guid campaignId, Guid requestingUserId, string userPseudo, CreateCombatSessionDto dto, string clientId)
        {
            await _access.EnsureGameMasterAsync(campaignId, requestingUserId);

            if (dto.MapStageId is Guid stageId && await _access.GetCampaignIdForStageAsync(stageId) != campaignId)
                throw new AppException("Scène introuvable dans cette campagne.", 400);

            var existing = await _repo.FetchActiveByCampaignIdAsync(campaignId);
            if (existing != null)
                throw new AppException("Un combat est déjà en cours pour cette campagne.", 409);

            var campaign = await _campaigns.FetchCampaignByIdAsync(campaignId)
                ?? throw new AppException("Campagne introuvable.", 404);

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

            // Automatic initiative: the players' tokens on the fight's level join at once, the server
            // rolling for each. Manual: each player clicks "Roll initiative" (the server rolls too).
            var settings = CampaignSettingsHelper.Parse(campaign.SettingsJson);
            if (settings.Combat.InitiativeMode == "auto" && dto.MapStageId is Guid fightStage)
            {
                var loaded = await _repo.FetchByIdAsync(created.Id) ?? created;
                var gameSystem = _gameSystems.Get(campaign.GameSystemKey);
                var playerTokens = (await _tokens.FetchAllTokenInStageAsync(fightStage)).Where(t => t.Character?.Owner != null);
                foreach (var token in playerTokens)
                    await _initiative.AddTokenAsync(loaded, token, gameSystem, campaign.GameSystemConfig, requestingUserId, userPseudo, clientId);
                created = loaded;
            }

            var result = created.ToCombatSessionDto();
            await _realtime.BroadcastCombatStarted(campaignId, result, clientId,
                CombatHpVisibility.PlayersView(created, result, !settings.Combat.ShowHpToPlayers));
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
            var result = created.ToCombatParticipantDto();
            var hideAdded = !created.HpVisible || await _hpVisibility.HpHiddenAsync(campaignId);
            await _realtime.BroadcastCombatParticipantAdded(session.CampaignId, result, clientId, hideAdded ? CombatHpVisibility.WithoutHp(result) : null);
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
            var result = updated.ToCombatParticipantDto();
            var hideUpdated = !updated.HpVisible || await _hpVisibility.HpHiddenAsync(campaignId);
            await _realtime.BroadcastCombatParticipantUpdated(session.CampaignId, result, clientId, hideUpdated ? CombatHpVisibility.WithoutHp(result) : null);
            return result;
        }

        public async Task RemoveParticipantAsync(Guid campaignId, Guid sessionId, Guid participantId, Guid requestingUserId, string clientId)
        {
            var session = await LoadSessionAsGmAsync(campaignId, sessionId, requestingUserId);

            var ordered = session.Participants.OrderBy(p => p.Order).ToList();
            var removedIndex = ordered.FindIndex(p => p.Id == participantId);
            if (removedIndex < 0)
                throw new AppException("Participant introuvable dans cette session.", 404);
            var removed = ordered[removedIndex];
            ordered.RemoveAt(removedIndex);

            // Orders stay 0..n-1 (the turn index and the join placement count on it).
            for (var i = 0; i < ordered.Count; i++)
                ordered[i].Order = i;

            // Same rule as the front (combat store removeParticipantById).
            if (ordered.Count == 0)
                session.CurrentTurnIndex = 0;
            else if (removedIndex < session.CurrentTurnIndex)
                session.CurrentTurnIndex--;
            else if (session.CurrentTurnIndex >= ordered.Count)
            {
                // The last one was playing: the turn passes to the first, new round.
                session.CurrentTurnIndex = 0;
                session.RoundNumber++;
            }

            await _repo.RemoveParticipantAsync(session, removed);
            await _realtime.BroadcastCombatParticipantRemoved(session.CampaignId, participantId, clientId);
            var afterRemove = session.ToCombatSessionDto();
            await _realtime.BroadcastCombatSessionUpdated(session.CampaignId, afterRemove, clientId,
                CombatHpVisibility.PlayersView(session, afterRemove, await _hpVisibility.HpHiddenAsync(campaignId)));
        }

        /// <summary>
        /// A token joins the fight. The server rolls its initiative (die + sheet bonus of the game system):
        /// a client never chooses it. Returns the session and the roll, which is also logged to the chat.
        /// </summary>
        public async Task<JoinCombatResultDto> JoinWithTokenAsync(Guid campaignId, Guid sessionId, Guid requestingUserId, string userPseudo, JoinCombatDto dto, string clientId)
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

            var campaign = await _campaigns.FetchCampaignByIdAsync(campaignId)
                ?? throw new AppException("Campagne introuvable.", 404);
            var roll = await _initiative.AddTokenAsync(session, token, _gameSystems.Get(campaign.GameSystemKey), campaign.GameSystemConfig, requestingUserId, userPseudo, clientId);

            var updatedSession = session.ToCombatSessionDto();
            var hidden = !CampaignSettingsHelper.Parse(campaign.SettingsJson).Combat.ShowHpToPlayers;
            await _realtime.BroadcastCombatSessionUpdated(session.CampaignId, updatedSession, clientId, CombatHpVisibility.PlayersView(session, updatedSession, hidden));
            return new JoinCombatResultDto
            {
                Session = await _hpVisibility.ForViewerAsync(campaignId, session, updatedSession, hidden, requestingUserId),
                Roll = roll,
            };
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
            var result = updated.ToCombatSessionDto();
            await _realtime.BroadcastCombatSessionUpdated(session.CampaignId, result, clientId,
                CombatHpVisibility.PlayersView(updated, result, await _hpVisibility.HpHiddenAsync(campaignId)));
            return result;
        }

        public async Task<CombatSessionDto> AdvanceTurnAsync(Guid campaignId, Guid sessionId, Guid requestingUserId, string clientId)
        {
            var session = await _repo.FetchByIdAsync(sessionId);
            if (session is null || session.CampaignId != campaignId)
                throw new AppException("Session de combat introuvable.", 404);
            if (session.Status != CombatStatus.Active)
                throw new AppException("La session de combat n'est plus active.", 409);

            // The GM moves the turn on; a player only ends the turn of their own character
            // (owner of the current participant's character, campaign in play).
            if (!await _access.IsGameMasterAsync(campaignId, requestingUserId))
            {
                var current = session.Participants.OrderBy(p => p.Order).ElementAtOrDefault(session.CurrentTurnIndex);
                if (current?.CharacterId is not Guid characterId)
                    throw new AppException("Seul le MJ peut passer ce tour.", 403);
                await _access.EnsureCanControlCharacterAsync(characterId, requestingUserId, PlayerActionScope.Map, campaignId);
            }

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
            var result = updated.ToCombatSessionDto();
            var hidden = await _hpVisibility.HpHiddenAsync(campaignId);
            await _realtime.BroadcastCombatTurnAdvanced(session.CampaignId, result, clientId, CombatHpVisibility.PlayersView(updated, result, hidden));
            return await _hpVisibility.ForViewerAsync(campaignId, updated, result, hidden, requestingUserId);
        }
    }
}
