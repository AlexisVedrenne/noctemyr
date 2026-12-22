using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.DTOs.Combat;
using Noctaris.DTOs.CharacterNote;
using Noctaris.DTOs.Condition;
using Noctaris.DTOs.Inventory;
using Noctaris.DTOs.Map;
using Noctaris.DTOs.MapPin;
using Noctaris.DTOs.Playlist;
using Noctaris.DTOs.Token;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using Noctaris.Hubs;
using Noctaris.Services.StageSnapshot;

namespace Noctaris.Services.Realtime
{

    public sealed class RealtimeNotifier : IRealtimeNotifier
    {
        private readonly IHubContext<GameHub, IGameClient> _hub;
        private readonly IStageSnapshotCache _snapshotCache;
        private readonly NoctarisContext _context;

        // Rule: every event that changes something inside StageSnapshotPayload (tokens with their
        // character and conditions, walls, lights) must invalidate the cached snapshot of that stage.
        public RealtimeNotifier(IHubContext<GameHub, IGameClient> hub, IStageSnapshotCache snapshotCache, NoctarisContext context)
        {
            _hub = hub;
            _snapshotCache = snapshotCache;
            _context = context;
        }

        // A character is embedded in each of its tokens: drop the snapshots of every stage of the campaign
        // (also works after a delete, when its tokens are already gone).
        private async Task InvalidateCampaignStagesAsync(string campaignId)
        {
            if (!_snapshotCache.Enabled || !Guid.TryParse(campaignId, out var id)) return;
            var stageIds = await _context.MapStages
                .Where(s => s.Map.Campaign.Id == id)
                .Select(s => s.Id)
                .ToListAsync();
            foreach (var stageId in stageIds)
                await _snapshotCache.InvalidateAsync(stageId.ToString());
        }
        private static string GroupName(string label,string stageId) => $"{label}:{stageId}";
        //Token
        public async Task BroadcastTokenCreated(string stageId, TokenDto token, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await _hub.Clients.Group(GroupName("stage", stageId)).TokenCreated(stageId, token, originClientId);
        }

        public async Task BroadcastTokenUpdated(string stageId, TokenUpdatedPayload payload, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await _hub.Clients.Group(GroupName("stage", stageId)).TokenUpdated(stageId, payload, originClientId);
        }

        public async Task BroadcastTokenDeleted(string stageId, string tokenId, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await _hub.Clients.Group(GroupName("stage", stageId)).TokenDeleted(stageId, tokenId, originClientId);
        }

        public async Task BroadcastTokenSheetUpdated(string stageId, string tokenId, string? sheetData, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await _hub.Clients.Group(GroupName("stage", stageId)).TokenSheetUpdated(stageId, tokenId, sheetData, originClientId);
        }

        //Character
        public Task BroadcastCharacterCreated(string campaignId, CharacterDto character, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).CharacterCreated(campaignId, character, originClientId);

        public async Task BroadcastCharacterUpdated(string campaignId, CharacterDto payload, string originClientId)
        {
            await InvalidateCampaignStagesAsync(campaignId);
            await _hub.Clients.Group(GroupName("campaign",campaignId)).CharacterUpdated(campaignId, payload, originClientId);
        }

        public async Task BroadcastCharacterDeleted(string campaignId,  string characterId, string originClientId)
        {
            await InvalidateCampaignStagesAsync(campaignId);
            await _hub.Clients.Group(GroupName("campaign",campaignId)).CharacterDeleted(campaignId, characterId, originClientId);
        }

        //Stage
        public Task BroadcastStageCreated(string campaignId,string mapId, MapStageDto stage, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).StageCreated(campaignId, mapId, stage, originClientId);

        public Task BroadcastStageUpdated(string stageId, MapStageDto payload, string originClientId)
            => _hub.Clients.Group(GroupName("stage", stageId)).StageUpdated(stageId, payload, originClientId);

        public Task BroadcastStageDeleted(string campaignId, string mapId, string stageId, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).StageDeleted(campaignId, mapId, stageId, originClientId);

        public Task BroadcastStageActivated(string campaignId, MapStageDto stage, string? originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).StageActivated(campaignId, stage, originClientId ?? string.Empty);

        public async Task BroadcastTokenMovedToStage(string campaignId, string sourceStageId, string targetStageId, TokenDto token, string? originClientId)
        {
            await _snapshotCache.InvalidateAsync(sourceStageId);
            await _snapshotCache.InvalidateAsync(targetStageId);
            await _hub.Clients.Group(GroupName("campaign", campaignId)).TokenMovedToStage(campaignId, sourceStageId, targetStageId, token, originClientId ?? string.Empty);
        }

        //Map
        public Task BroadcastMapCreated(string campaignId, MapDto payload, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).MapCreated(campaignId, payload, originClientId);
        public Task BroadcastMapUpdated(string campaignId, MapDto payload, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).MapUpdated(campaignId, payload, originClientId);
        public Task BroadcastMapDeleted(string campaignId, string mapId, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).MapDeleted(campaignId, mapId, originClientId);

        //Chat
        public Task BroadcastMessageCreated(string campaignId, ChatMessageDto message, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).MessageCreated(campaignId, message, originClientId);
        public Task BroadcastMessageDeleted(string campaignId, string messageId, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).MessageDeleted(campaignId, messageId, originClientId);
        public async Task BroadcastPrivateMessage(string senderId, string targetUserId, string campaignId, ChatMessageDto message, string originClientId)
        {
            await _hub.Clients.Group($"user:{senderId}").MessageCreated(campaignId, message, originClientId);
            await _hub.Clients.Group($"user:{targetUserId}").MessageCreated(campaignId, message, originClientId);
        }
        // Secret roll result: its author and the GMs (a GM author gets it twice; clients drop the copy by id).
        public async Task BroadcastSecretRoll(string userId, string campaignId, ChatMessageDto message, string originClientId)
        {
            await _hub.Clients.Group(HubGroups.User(userId)).MessageCreated(campaignId, message, originClientId);
            await _hub.Clients.Group(HubGroups.CampaignGm(campaignId)).MessageCreated(campaignId, message, originClientId);
        }

        // "Secret roll, result hidden": the players (the GMs see the result itself).
        public Task BroadcastSecretRollNotice(string campaignId, ChatMessageDto message, string originClientId)
            => _hub.Clients.Group(HubGroups.CampaignPlayers(campaignId)).MessageCreated(campaignId, message, originClientId);

        public async Task BroadcastGameMasterMessage(string campaignId, string authorId, bool authorIsGm, ChatMessageDto message, string originClientId)
        {
            await _hub.Clients.Group(HubGroups.CampaignGm(campaignId)).MessageCreated(campaignId, message, originClientId);
            if (!authorIsGm)
                await _hub.Clients.Group(HubGroups.User(authorId)).MessageCreated(campaignId, message, originClientId);
        }

        public Task BroadcastCampaignStatusChanged(string campaignId, string status, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).CampaignStatusChanged(campaignId, status, originClientId);

        public Task BroadcastCampaignSettingsChanged(string campaignId, string settingsJson, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).CampaignSettingsChanged(campaignId, settingsJson, originClientId);

        public Task BroadcastGameSystemConfigChanged(string campaignId, string config, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).GameSystemConfigChanged(campaignId, config, originClientId);

        public Task BroadcastCampaignPlayersChanged(string campaignId)
            => _hub.Clients.Group(HubGroups.Campaign(campaignId)).CampaignPlayersChanged(campaignId);

        // The GMs keep every level of the map up to date even when they look at another one.
        public Task BroadcastLevelSynced(string campaignId, string stageId, MapStageDto payload, string originClientId)
            => Task.WhenAll(
                _hub.Clients.Group(HubGroups.Stage(stageId)).StageUpdated(stageId, payload, originClientId),
                _hub.Clients.Group(HubGroups.CampaignGm(campaignId)).StageUpdated(stageId, payload, originClientId));

        public async Task RevokeCampaignAccessAsync(string campaignId, string userId)
        {
            await _hub.Clients.Group(HubGroups.User(userId)).CampaignAccessRevoked(campaignId);
            // Let the message leave before the sockets close; the client leaves the game on it.
            await Task.Delay(300);
            GameHub.AbortCampaignConnections(campaignId, userId);
        }

        public async Task RefreshCampaignConnectionsAsync(string campaignId, string userId)
        {
            await _hub.Clients.Group(HubGroups.User(userId)).CampaignRoleChanged(campaignId);
            await Task.Delay(300);
            GameHub.AbortCampaignConnections(campaignId, userId);
        }

        //Journal — private entries are GM-only and must never reach player sockets.
        public Task BroadcastJournalEntryCreated(string campaignId, JournalEntryDto entry, string originClientId)
            => entry.IsPublic
                ? _hub.Clients.Group(HubGroups.Campaign(campaignId)).JournalEntryCreated(campaignId, entry, originClientId)
                : _hub.Clients.Group(HubGroups.CampaignGm(campaignId)).JournalEntryCreated(campaignId, entry, originClientId);

        public async Task BroadcastJournalEntryUpdated(string campaignId, JournalEntryDto entry, string originClientId)
        {
            if (entry.IsPublic)
            {
                await _hub.Clients.Group(HubGroups.Campaign(campaignId)).JournalEntryUpdated(campaignId, entry, originClientId);
                return;
            }
            await _hub.Clients.Group(HubGroups.CampaignGm(campaignId)).JournalEntryUpdated(campaignId, entry, originClientId);
            // The entry may have just switched from public to private: players drop it, with no content sent.
            await _hub.Clients.Group(HubGroups.CampaignPlayers(campaignId)).JournalEntryDeleted(campaignId, entry.Id.ToString(), originClientId);
        }

        public Task BroadcastJournalEntryDeleted(string campaignId, string entryId, string originClientId)
            => _hub.Clients.Group(HubGroups.Campaign(campaignId)).JournalEntryDeleted(campaignId, entryId, originClientId);

        //MapPin — hidden, non-interactive pins (GM notes) are GM-only.
        // Hidden pins that are clickable or trigger on approach are still sent to players:
        // they are revealed client-side when triggered.
        public static bool IsPinSentToPlayers(MapPinDto pin)
            => pin.IsVisibleToPlayers || pin.IsClickable || pin.TriggerOnApproach;

        public Task BroadcastMapPinCreated(string stageId, MapPinDto pin, string originClientId)
            => IsPinSentToPlayers(pin)
                ? _hub.Clients.Group(HubGroups.Stage(stageId)).MapPinCreated(stageId, pin, originClientId)
                : _hub.Clients.Group(HubGroups.StageGm(stageId)).MapPinCreated(stageId, pin, originClientId);

        public async Task BroadcastMapPinUpdated(string stageId, MapPinDto pin, string originClientId)
        {
            await _hub.Clients.Group(HubGroups.StageGm(stageId)).MapPinUpdated(stageId, pin, originClientId);
            await SendPinStateToPlayers(stageId, pin, originClientId);
        }

        public Task BroadcastMapPinDeleted(string stageId, string pinId, string originClientId)
            => _hub.Clients.Group(HubGroups.Stage(stageId)).MapPinDeleted(stageId, pinId, originClientId);

        public async Task BroadcastMapPinVisibilityChanged(string stageId, MapPinDto pin, string originClientId)
        {
            await _hub.Clients.Group(HubGroups.StageGm(stageId)).MapPinVisibilityChanged(stageId, pin.Id.ToString(), pin.IsVisibleToPlayers, originClientId);
            await SendPinStateToPlayers(stageId, pin, originClientId);
        }

        // Players either get the full pin (client upserts it) or a delete, never a hidden GM note.
        private Task SendPinStateToPlayers(string stageId, MapPinDto pin, string originClientId)
            => IsPinSentToPlayers(pin)
                ? _hub.Clients.Group(HubGroups.StagePlayers(stageId)).MapPinUpdated(stageId, pin, originClientId)
                : _hub.Clients.Group(HubGroups.StagePlayers(stageId)).MapPinDeleted(stageId, pin.Id.ToString(), originClientId);

        //Fog
        public Task BroadcastFogReset(string stageId)
            => _hub.Clients.Group(GroupName("stage", stageId)).FogReset(stageId);

        //Condition
        public async Task BroadcastConditionAdded(string stageId, string tokenId, TokenConditionDto condition, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await _hub.Clients.Group(GroupName("stage", stageId)).ConditionAdded(stageId, tokenId, condition, originClientId);
        }

        public async Task DisconnectUserAsync(string userId)
        {
            await _hub.Clients.Group(HubGroups.User(userId)).AccountDisabled();
            // Let the message leave before the sockets close; the client signs out on it.
            await Task.Delay(300);
            GameHub.AbortUserConnections(userId);
        }

        public async Task InvalidateStageSnapshotsAsync(IEnumerable<string> stageIds)
        {
            foreach (var stageId in stageIds)
                await _snapshotCache.InvalidateAsync(stageId);
        }

        public async Task BroadcastConditionRemoved(string stageId, string tokenId, string conditionId, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await _hub.Clients.Group(GroupName("stage", stageId)).ConditionRemoved(stageId, tokenId, conditionId, originClientId);
        }

        // Definitions are global (not secret, no campaign): every open connection gets them.
        public Task BroadcastConditionDefinitionSaved(ConditionDefinitionDto definition)
            => _hub.Clients.All.ConditionDefinitionSaved(definition);

        public Task BroadcastConditionDefinitionDeleted(Guid definitionId)
            => _hub.Clients.All.ConditionDefinitionDeleted(definitionId.ToString());

        //Combat
        // Hidden HP: GMs get the full data, the players' group the view without them (never the campaign group).
        private Task ToCampaignSplit<T>(Guid campaignId, T full, T? playersView, Func<IGameClient, T, Task> send) where T : class
        {
            var id = campaignId.ToString();
            if (playersView is null) return send(_hub.Clients.Group(HubGroups.Campaign(id)), full);
            return Task.WhenAll(
                send(_hub.Clients.Group(HubGroups.CampaignGm(id)), full),
                send(_hub.Clients.Group(HubGroups.CampaignPlayers(id)), playersView));
        }

        public Task BroadcastCombatStarted(Guid campaignId, CombatSessionDto session, string originClientId, CombatSessionDto? playersView = null)
            => ToCampaignSplit(campaignId, session, playersView, (c, s) => c.CombatStarted(campaignId, s, originClientId));

        public Task BroadcastCombatEnded(Guid campaignId, Guid sessionId, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId.ToString())).CombatEnded(campaignId, sessionId, originClientId);

        public Task BroadcastCombatParticipantAdded(Guid campaignId, CombatParticipantDto participant, string originClientId, CombatParticipantDto? playersView = null)
            => ToCampaignSplit(campaignId, participant, playersView, (c, p) => c.CombatParticipantAdded(campaignId, p, originClientId));

        public Task BroadcastCombatParticipantUpdated(Guid campaignId, CombatParticipantDto participant, string originClientId, CombatParticipantDto? playersView = null)
            => ToCampaignSplit(campaignId, participant, playersView, (c, p) => c.CombatParticipantUpdated(campaignId, p, originClientId));

        public Task BroadcastCombatParticipantRemoved(Guid campaignId, Guid participantId, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId.ToString())).CombatParticipantRemoved(campaignId, participantId, originClientId);

        public Task BroadcastCombatSessionUpdated(Guid campaignId, CombatSessionDto session, string originClientId, CombatSessionDto? playersView = null)
            => ToCampaignSplit(campaignId, session, playersView, (c, s) => c.CombatSessionUpdated(campaignId, s, originClientId));

        public Task BroadcastCombatTurnAdvanced(Guid campaignId, CombatSessionDto session, string originClientId, CombatSessionDto? playersView = null)
            => ToCampaignSplit(campaignId, session, playersView, (c, s) => c.CombatTurnAdvanced(campaignId, s, originClientId));

        //Inventory
        public Task BroadcastInventoryItemAdded(string campaignId, string characterId, InventoryItemDto item, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).InventoryItemAdded(campaignId, characterId, item, originClientId);

        public Task BroadcastInventoryItemUpdated(string campaignId, string characterId, InventoryItemDto item, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).InventoryItemUpdated(campaignId, characterId, item, originClientId);

        public Task BroadcastInventoryItemRemoved(string campaignId, string characterId, string itemId, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).InventoryItemRemoved(campaignId, characterId, itemId, originClientId);

        public Task BroadcastInventoryItemGiven(string campaignId, string fromCharacterId, string toCharacterId, InventoryItemDto item, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).InventoryItemGiven(campaignId, fromCharacterId, toCharacterId, item, originClientId);

        //Wall
        public async Task BroadcastWallCreated(string stageId, WallDto wall, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await _hub.Clients.Group(GroupName("stage", stageId)).WallCreated(stageId, wall, originClientId);
        }

        public async Task BroadcastWallUpdated(string stageId, WallDto wall, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await _hub.Clients.Group(GroupName("stage", stageId)).WallUpdated(stageId, wall, originClientId);
        }

        public async Task BroadcastWallDeleted(string stageId, string wallId, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await _hub.Clients.Group(GroupName("stage", stageId)).WallDeleted(stageId, wallId, originClientId);
        }

        //Character notes — private ones go to the GMs and their author only.
        public async Task BroadcastCharacterNoteSaved(string campaignId, CharacterNoteDto note, string originClientId, bool authorIsGm)
        {
            if (note.IsShared)
            {
                await _hub.Clients.Group(HubGroups.Campaign(campaignId)).CharacterNoteSaved(campaignId, note, originClientId);
                return;
            }
            // It may have just been made private: the players drop it (no content sent), then the GMs and
            // its author get it (sent after, so the author ends up with the note).
            await _hub.Clients.Group(HubGroups.CampaignPlayers(campaignId))
                .CharacterNoteDeleted(campaignId, note.CharacterId.ToString(), note.Id.ToString(), originClientId);
            await _hub.Clients.Group(HubGroups.CampaignGm(campaignId)).CharacterNoteSaved(campaignId, note, originClientId);
            // A GM author already got it with the GMs.
            if (!authorIsGm)
                await _hub.Clients.Group(HubGroups.User(note.AuthorId.ToString())).CharacterNoteSaved(campaignId, note, originClientId);
        }

        public Task BroadcastCharacterNoteDeleted(string campaignId, string characterId, string noteId, string originClientId)
            => _hub.Clients.Group(HubGroups.Campaign(campaignId)).CharacterNoteDeleted(campaignId, characterId, noteId, originClientId);

        //Roof (not in the stage snapshot: no cache to clear)
        public Task BroadcastRoofCreated(string stageId, RoofDto roof, string originClientId)
            => _hub.Clients.Group(GroupName("stage", stageId)).RoofCreated(stageId, roof, originClientId);

        public Task BroadcastRoofUpdated(string stageId, RoofDto roof, string originClientId)
            => _hub.Clients.Group(GroupName("stage", stageId)).RoofUpdated(stageId, roof, originClientId);

        public Task BroadcastRoofDeleted(string stageId, string roofId, string originClientId)
            => _hub.Clients.Group(GroupName("stage", stageId)).RoofDeleted(stageId, roofId, originClientId);

        //LightSource
        public async Task BroadcastLightCreated(string stageId, LightSourceDto light, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await _hub.Clients.Group(GroupName("stage", stageId)).LightCreated(stageId, light, originClientId);
        }

        public async Task BroadcastLightUpdated(string stageId, LightSourceDto light, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await _hub.Clients.Group(GroupName("stage", stageId)).LightUpdated(stageId, light, originClientId);
        }

        public async Task BroadcastLightDeleted(string stageId, string lightId, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await _hub.Clients.Group(GroupName("stage", stageId)).LightDeleted(stageId, lightId, originClientId);
        }

        public Task BroadcastTimeOfDayChanged(string stageId, float timeOfDay, string originClientId)
            => _hub.Clients.Group(GroupName("stage", stageId)).TimeOfDayChanged(stageId, timeOfDay, originClientId);

        //Playlist
        public Task BroadcastPlaylistPlay(string campaignId, PlaylistTrackDto track, bool loopTrack, bool loopPlaylist, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).PlaylistPlay(campaignId, track, loopTrack, loopPlaylist, originClientId);

        public Task BroadcastPlaylistStop(string campaignId, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).PlaylistStop(campaignId, originClientId);

        public Task BroadcastPlaylistLoopsChanged(string campaignId, bool loopTrack, bool loopPlaylist, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).PlaylistLoopsChanged(campaignId, loopTrack, loopPlaylist, originClientId);

        //Weather
        public Task BroadcastWeatherChanged(string stageId, string weatherType, float intensity, bool soundEnabled, float soundVolume, string originClientId)
            => _hub.Clients.Group(GroupName("stage", stageId)).WeatherChanged(stageId, weatherType, intensity, soundEnabled, soundVolume, originClientId);
    }
}
