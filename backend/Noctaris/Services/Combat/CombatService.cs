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
using Noctaris.Services.CharacterService;
using Noctaris.Services.ChatService;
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
        private readonly ICharacterService _characterService;
        private readonly IChatService _chat;
        private readonly GameSystemRegistry _gameSystems;
        private readonly ICharacterViewResolver _views;

        public CombatService(ICombatRepository repo, IRealtimeNotifier realtime,
            ICharacterRepository characters, ITokenRepository tokens, ICampaignAccessService access,
            ICampaignRepository campaigns, ICharacterService characterService, IChatService chat, GameSystemRegistry gameSystems,
            ICharacterViewResolver views)
        {
            _views = views;
            _repo = repo;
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

        // ── Hidden HP ────────────────────────────────────────────────────────────
        // "Players see HP" off (campaign settings, combat tab) or a participant's own flag: players never
        // receive those HP (filtering on screen protects nothing). GMs get everything; a player gets the
        // HP of their own characters in answers to them, none in the players' group broadcasts (their
        // sheet carries them).

        private async Task<bool> HpHiddenAsync(Guid campaignId)
            => !CampaignSettingsHelper.Parse(await _campaigns.GetSettingsJsonAsync(campaignId)).Combat.ShowHpToPlayers;

        /// <summary>Whether <paramref name="viewerId"/> (null = the players' group) may not see this participant's HP.</summary>
        private static bool HidesHp(CombatParticipant p, bool hidden, Guid? viewerId)
            => (hidden || !p.HpVisible) && (viewerId is not Guid viewer || p.Character?.Owner?.Id != viewer);

        private static CombatParticipantDto WithoutHp(CombatParticipantDto p) => new()
        {
            Id = p.Id,
            CombatSessionId = p.CombatSessionId,
            TokenId = p.TokenId,
            CharacterId = p.CharacterId,
            Name = p.Name,
            Initiative = p.Initiative,
            CurrentHp = 0,
            MaxHp = 0,
            HpVisible = false,
            Order = p.Order,
        };

        /// <summary>The session as players see it, or null when nothing is hidden (everyone gets the same).</summary>
        private static CombatSessionDto? PlayersView(CombatSession session, CombatSessionDto dto, bool hidden, Guid? viewerId = null)
        {
            var masked = session.Participants.Where(p => HidesHp(p, hidden, viewerId)).Select(p => p.Id).ToHashSet();
            if (masked.Count == 0) return null;
            return new CombatSessionDto
            {
                Id = dto.Id,
                CampaignId = dto.CampaignId,
                MapStageId = dto.MapStageId,
                Status = dto.Status,
                CurrentTurnIndex = dto.CurrentTurnIndex,
                RoundNumber = dto.RoundNumber,
                CreatedAt = dto.CreatedAt,
                UpdatedAt = dto.UpdatedAt,
                Participants = dto.Participants.Select(p => masked.Contains(p.Id) ? WithoutHp(p) : p).ToList(),
            };
        }

        /// <summary>Answer to the user who asked: everything for a GM, their own view for a player.</summary>
        private async Task<CombatSessionDto> ForViewerAsync(Guid campaignId, CombatSession session, CombatSessionDto dto, bool hidden, Guid viewerId)
            => await _access.IsGameMasterAsync(campaignId, viewerId) ? dto : PlayersView(session, dto, hidden, viewerId) ?? dto;

        public async Task<CombatSessionDto?> GetActiveSessionAsync(Guid campaignId, Guid viewerId)
        {
            var session = await _repo.FetchActiveByCampaignIdAsync(campaignId);
            if (session is null) return null;
            return await ForViewerAsync(campaignId, session, session.ToCombatSessionDto(), await HpHiddenAsync(campaignId), viewerId);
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
                    await AddTokenAsync(loaded, token, gameSystem, campaign.GameSystemConfig, requestingUserId, userPseudo, clientId);
                created = loaded;
            }

            var result = created.ToCombatSessionDto();
            await _realtime.BroadcastCombatStarted(campaignId, result, clientId,
                PlayersView(created, result, !settings.Combat.ShowHpToPlayers));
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
            var hideAdded = !created.HpVisible || await HpHiddenAsync(campaignId);
            await _realtime.BroadcastCombatParticipantAdded(session.CampaignId, result, clientId, hideAdded ? WithoutHp(result) : null);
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
            var hideUpdated = !updated.HpVisible || await HpHiddenAsync(campaignId);
            await _realtime.BroadcastCombatParticipantUpdated(session.CampaignId, result, clientId, hideUpdated ? WithoutHp(result) : null);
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
                PlayersView(session, afterRemove, await HpHiddenAsync(campaignId)));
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
            var roll = await AddTokenAsync(session, token, _gameSystems.Get(campaign.GameSystemKey), campaign.GameSystemConfig, requestingUserId, userPseudo, clientId);

            var updatedSession = session.ToCombatSessionDto();
            var hidden = !CampaignSettingsHelper.Parse(campaign.SettingsJson).Combat.ShowHpToPlayers;
            await _realtime.BroadcastCombatSessionUpdated(session.CampaignId, updatedSession, clientId, PlayersView(session, updatedSession, hidden));
            return new JoinCombatResultDto
            {
                Session = await ForViewerAsync(campaignId, session, updatedSession, hidden, requestingUserId),
                Roll = roll,
            };
        }

        /// <summary>
        /// Adds a token to a loaded session with a server-rolled initiative, inserted in the turn order,
        /// HP mirrored from its sheet (the game system's defaults for a sheet never saved). Players'
        /// rolls are logged to everyone, other tokens' (NPCs, maybe unseen) to the GMs only.
        /// </summary>
        private async Task<InitiativeRollDto> AddTokenAsync(CombatSession session, Token token, IGameSystem gameSystem, string? systemConfig, Guid userId, string userPseudo, string clientId)
        {
            if (session.Participants.Any(p => p.TokenId == token.Id))
                throw new AppException("Ce token participe déjà au combat.", 409);

            var sheet = await SheetOfAsync(token, token.Character, session.CampaignId);
            if (token.Character != null && string.IsNullOrWhiteSpace(sheet)) sheet = gameSystem.DefaultSheet();

            var die = Math.Max(2, gameSystem.InitiativeDieFor(systemConfig));
            var rolled = Random.Shared.Next(1, die + 1);
            // Advantage / Disadvantage of the game system (5E: armor without training): two dice, keep one.
            var edge = Math.Sign(gameSystem.InitiativeEdge(sheet));
            int? dropped = null;
            if (edge != 0)
            {
                var other = Random.Shared.Next(1, die + 1);
                var kept = edge > 0 ? Math.Max(rolled, other) : Math.Min(rolled, other);
                dropped = kept == rolled ? other : rolled;
                rolled = kept;
            }
            var bonus = gameSystem.GetInitiativeBonus(sheet, systemConfig);
            var roll = new InitiativeRollDto { Die = die, Roll = rolled, Bonus = bonus, Total = rolled + bonus, Dropped = dropped, Edge = edge };

            // Before the first one (in the current order, which the GM may have rearranged) with a lower
            // initiative; ties go after. Orders are rewritten 0..n-1 around the new slot.
            var ordered = session.Participants.OrderBy(p => p.Order).ToList();
            var insertPos = ordered.FindIndex(p => p.Initiative < roll.Total);
            if (insertPos < 0) insertPos = ordered.Count;

            // Shift the tracked entities (not raw SQL): the returned / broadcast session must carry
            // the new orders, a raw UPDATE left the loaded participants with stale, duplicated ones.
            for (var i = 0; i < ordered.Count; i++)
                ordered[i].Order = i < insertPos ? i : i + 1;

            if (ordered.Count > 0 && session.CurrentTurnIndex >= insertPos)
                session.CurrentTurnIndex++;

            // HP mirror filled from the sheet: what clients that do not have the token loaded show.
            var (currentHp, maxHp) = string.IsNullOrWhiteSpace(sheet) ? (0, 0) : gameSystem.GetHp(sheet, systemConfig);
            var name = await ParticipantNameAsync(token);

            await _repo.JoinAsync(session, new CombatParticipant
            {
                Id = Guid.NewGuid(),
                CombatSessionId = session.Id,
                TokenId = token.Id,
                CharacterId = token.Character?.Id,
                Name = name,
                Initiative = roll.Total,
                CurrentHp = currentHp,
                MaxHp = maxHp,
                HpVisible = true,
                Order = insertPos,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
            });

            var edgeText = roll.Dropped is int drop ? $" ({(roll.Edge > 0 ? "Avantage" : "Désavantage")}, {drop} écarté)" : "";
            var detail = roll.Bonus == 0
                ? $"d{roll.Die} : {roll.Roll}{edgeText}"
                : $"d{roll.Die} : {roll.Roll}{edgeText} {(roll.Bonus > 0 ? "+" : "−")} {Math.Abs(roll.Bonus)}";
            var gmOnly = token.Character?.Owner == null;
            await _chat.PostCombatLogAsync(session.CampaignId, userId, userPseudo, $"Initiative de {name} : {roll.Total} ({detail})", gmOnly, clientId);
            return roll;
        }

        /// <summary>
        /// "Gobelin 2" when the character has several tokens on the level: same numbering as the map
        /// (token ids in order, utils/tokenLabel.ts), so the list and the chat say which one.
        /// </summary>
        private async Task<string> ParticipantNameAsync(Token token)
        {
            var name = token.Character?.Name ?? "Inconnu";
            if (token.Character == null) return name;
            var ids = (await _tokens.FetchAllTokenInStageAsync(token.StageId))
                .Where(t => t.Character?.Id == token.Character.Id)
                .Select(t => t.Id.ToString())
                .OrderBy(id => id, StringComparer.Ordinal)
                .ToList();
            return ids.Count > 1 ? $"{name} {ids.IndexOf(token.Id.ToString()) + 1}" : name;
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
                PlayersView(updated, result, await HpHiddenAsync(campaignId)));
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
                var sheet = character == null ? null : await SheetOfAsync(token!, character, campaignId);
                // A sheet never saved still has the game system's HP (what the sheet shows).
                if (character != null && string.IsNullOrWhiteSpace(sheet)) sheet = gameSystem.DefaultSheet();

                if (character != null && !string.IsNullOrWhiteSpace(sheet))
                {
                    var hp = gameSystem.GetHp(sheet, campaign.GameSystemConfig);
                    before = hp.Current;
                    // A system with its own damage rule (5E: Temporary Hit Points first) gives its patch.
                    var patch = gameSystem.HpChangePatch(sheet, dto.Amount, heal) ?? gameSystem.GetHpPatch(Math.Clamp(hp.Current + delta, 0, hp.Max));
                    var res = await _characterService.ApplySheetPatchAsync(character, token, campaignId, campaign.GameSystemKey, campaign.GameSystemConfig,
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
            await _realtime.BroadcastCombatSessionUpdated(campaignId, result, clientId, PlayersView(updated, result, hidden));

            // Hidden HP (campaign setting or participant flag): the log goes to the GMs and the author only.
            var gmOnly = hidden || targets.Any(p => !p.HpVisible);
            var what = heal ? $"{dto.Amount} PV soignés" : $"{dto.Amount} dégâts";
            await _chat.PostCombatLogAsync(campaignId, requestingUserId, userPseudo, $"{what} : {string.Join(", ", lines)}", gmOnly, clientId);

            return await ForViewerAsync(campaignId, updated, result, hidden, requestingUserId);
        }

        /// <summary>Sheet the token reads: its own one for an unlinked character, else the character's
        /// (in the version the combat's campaign uses: a shared character with the sync off has its copy).</summary>
        private async Task<string?> SheetOfAsync(Token token, Character? character, Guid campaignId)
        {
            if (character == null) return null;
            var v = (await _views.ForCampaignAsync(character, campaignId)).Fields;
            return (v.TokensShareSheet ? null : token.SheetData) ?? v.SheetData;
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
            var hidden = await HpHiddenAsync(campaignId);
            await _realtime.BroadcastCombatTurnAdvanced(session.CampaignId, result, clientId, PlayersView(updated, result, hidden));
            return await ForViewerAsync(campaignId, updated, result, hidden, requestingUserId);
        }
    }
}
