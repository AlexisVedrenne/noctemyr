using System.Collections.Concurrent;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Noctaris.DTOs.Combat;
using Noctaris.DTOs.Condition;
using Noctaris.DTOs.Inventory;
using Noctaris.DTOs.Map;
using Noctaris.DTOs.MapPin;
using Noctaris.DTOs.Playlist;
using Noctaris.Services.MapService;
using Noctaris.Services.Realtime;
using Noctaris.Services.StageSnapshot;
using Noctaris.Services.TokenService;
using Noctaris.DTOs.Token;
using Noctaris.DTOs.World;

namespace Noctaris.Hubs
{
    public interface IGameClient
    {
        //Token
        Task TokenCreated(string stageId, TokenDto token, string originClientId);
        Task TokenUpdated(string stageId, TokenUpdatedPayload payload, string originClientId);
        Task TokenDeleted(string stageId, string tokenId, string originClientId);
        Task StageSnapshot(string stageId, StageSnapshotPayload payload);
        //Character
        Task CharacterCreated(string campaignId, CharacterDto character, string originClientId);
        Task CharacterUpdated(string campaignId, CharacterDto payload, string originClientId);
        Task CharacterDeleted(string campaignId, string characterId, string originClientId);
        //Stage
        Task StageCreated(string campaignId,string mapId, MapStageDto stage, string originClientId);
        Task StageUpdated(string stageId, MapStageDto payload, string originClientId);
        Task StageDeleted(string campaignId, string mapId,string stageId, string originClientId);
        Task StageActivated(string campaignId, MapStageDto stage, string originClientId);
        Task TokenMovedToStage(string campaignId, string sourceStageId, string targetStageId, TokenDto token, string originClientId);
        //map
        Task MapCreated(string campaignId, MapDto payload, string originClientId);
        Task MapUpdated(string campaignId, MapDto payload, string originClientId);
        Task MapDeleted(string campaignId, string mapId, string originClientId);
        //Chat
        Task MessageCreated(string campaignId, ChatMessageDto message, string originClientId);
        Task MessageDeleted(string campaignId, string messageId, string originClientId);
        //Campaign
        Task CampaignStatusChanged(string campaignId, string status, string originClientId);
        Task CampaignSettingsChanged(string campaignId, string settingsJson, string originClientId);
        //Journal
        Task JournalEntryCreated(string campaignId, JournalEntryDto entry, string originClientId);
        Task JournalEntryUpdated(string campaignId, JournalEntryDto entry, string originClientId);
        Task JournalEntryDeleted(string campaignId, string entryId, string originClientId);
        //MapPin
        Task MapPinCreated(string stageId, MapPinDto pin, string originClientId);
        Task MapPinUpdated(string stageId, MapPinDto pin, string originClientId);
        Task MapPinDeleted(string stageId, string pinId, string originClientId);
        Task MapPinVisibilityChanged(string stageId, string pinId, bool isVisible, string originClientId);
        //Fog
        Task FogReset(string stageId);
        //Ping
        Task PingReceived(string stageId, float x, float y, string senderName, string senderId);
        //Condition
        Task ConditionAdded(string stageId, string tokenId, TokenConditionDto condition, string originClientId);
        Task ConditionRemoved(string stageId, string tokenId, string conditionId, string originClientId);
        //Combat
        Task CombatStarted(Guid campaignId, CombatSessionDto session, string originClientId);
        Task CombatEnded(Guid campaignId, Guid sessionId, string originClientId);
        Task CombatParticipantAdded(Guid campaignId, CombatParticipantDto participant, string originClientId);
        Task CombatParticipantUpdated(Guid campaignId, CombatParticipantDto participant, string originClientId);
        Task CombatParticipantRemoved(Guid campaignId, Guid participantId, string originClientId);
        Task CombatSessionUpdated(Guid campaignId, CombatSessionDto session, string originClientId);
        Task CombatTurnAdvanced(Guid campaignId, CombatSessionDto session, string originClientId);
        //Inventory
        Task InventoryItemAdded(string campaignId, string characterId, InventoryItemDto item, string originClientId);
        Task InventoryItemUpdated(string campaignId, string characterId, InventoryItemDto item, string originClientId);
        Task InventoryItemRemoved(string campaignId, string characterId, string itemId, string originClientId);
        Task InventoryItemGiven(string campaignId, string fromCharacterId, string toCharacterId, InventoryItemDto item, string originClientId);
        //Wall
        Task WallCreated(string stageId, WallDto wall, string originClientId);
        Task WallUpdated(string stageId, WallDto wall, string originClientId);
        Task WallDeleted(string stageId, string wallId, string originClientId);
        //LightSource
        Task LightCreated(string stageId, LightSourceDto light, string originClientId);
        Task LightUpdated(string stageId, LightSourceDto light, string originClientId);
        Task LightDeleted(string stageId, string lightId, string originClientId);
        Task TimeOfDayChanged(string stageId, float timeOfDay, string originClientId);
        //Playlist
        Task PlaylistPlay(string campaignId, PlaylistTrackDto track, bool loopTrack, bool loopPlaylist, string originClientId);
        Task PlaylistStop(string campaignId, string originClientId);
        //Weather
        Task WeatherChanged(string stageId, string weatherType, float intensity, bool soundEnabled, float soundVolume, string originClientId);
        //Ruler (ephemeral)
        Task RulerUpdated(string stageId, string senderId, string senderName, string senderColor, float? fromX, float? fromY, float? toX, float? toY);
        //Drawing (ephemeral)
        Task DrawingReceived(string stageId, string senderId, string senderColor, float[] points);
        //Presence
        Task UserConnected(string campaignId, string userId);
        Task UserDisconnected(string campaignId, string userId);
        Task ConnectedUsersSnapshot(string campaignId, IEnumerable<string> userIds);
        //Speaking
        Task PlayerSpeaking(string stageId, string userId, string tokenId);
        Task PlayerStoppedSpeaking(string stageId, string userId);
    }

    [Authorize]
    public sealed class GameHub : Hub<IGameClient>
    {
        private static string GroupName(string label,string stageId) => $"{label}:{stageId}";
        private static readonly ConcurrentDictionary<string, long> _lastRulerTick = new();
        private static readonly ConcurrentDictionary<string, string> _connectionCampaign = new();
        private static readonly ConcurrentDictionary<string, ConcurrentDictionary<string, byte>> _campaignActiveUsers = new();

        private readonly ITokenService _tokenService;
        private readonly IMapService _mapService;
        private readonly IStageSnapshotCache _snapshotCache;

        public GameHub(ITokenService tokenService, IMapService mapService, IStageSnapshotCache snapshotCache)
        {
            _tokenService = tokenService;
            _mapService = mapService;
            _snapshotCache = snapshotCache;
        }

        public override async Task OnConnectedAsync()
        {
            var userId = Context.UserIdentifier;
            if (!string.IsNullOrEmpty(userId))
                await Groups.AddToGroupAsync(Context.ConnectionId, $"user:{userId}");
            await base.OnConnectedAsync();
        }

        public override async Task OnDisconnectedAsync(Exception? exception)
        {
            _lastRulerTick.TryRemove(Context.ConnectionId, out _);
            if (_connectionCampaign.TryRemove(Context.ConnectionId, out var campaignId))
            {
                var userId = Context.UserIdentifier ?? "";
                if (_campaignActiveUsers.TryGetValue(campaignId, out var users))
                    users.TryRemove(userId, out _);
                await Clients.Group(GroupName("campaign", campaignId)).UserDisconnected(campaignId, userId);
            }
            await base.OnDisconnectedAsync(exception);
        }

        public async Task JoinStage(string stageId)
        {
            if (!string.IsNullOrWhiteSpace(stageId))
                await Groups.AddToGroupAsync(Context.ConnectionId, GroupName("stage",stageId));
        }

        public async Task LeaveStage(string stageId)
        {
            if (!string.IsNullOrWhiteSpace(stageId))
                await Groups.RemoveFromGroupAsync(Context.ConnectionId, GroupName("stage", stageId));
        }
        public async Task JoinCampaign(string campaignId)
        {
            if (string.IsNullOrWhiteSpace(campaignId)) return;
            _connectionCampaign[Context.ConnectionId] = campaignId;
            await Groups.AddToGroupAsync(Context.ConnectionId, GroupName("campaign", campaignId));
            var userId = Context.UserIdentifier ?? "";
            var users = _campaignActiveUsers.GetOrAdd(campaignId, _ => new ConcurrentDictionary<string, byte>());
            var snapshot = users.Keys.ToList();
            await Clients.Caller.ConnectedUsersSnapshot(campaignId, snapshot);
            users.TryAdd(userId, 0);
            await Clients.OthersInGroup(GroupName("campaign", campaignId)).UserConnected(campaignId, userId);
        }

        public async Task LeaveCampaign(string campaignId)
        {
            if (string.IsNullOrWhiteSpace(campaignId)) return;
            _connectionCampaign.TryRemove(Context.ConnectionId, out _);
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, GroupName("campaign", campaignId));
            var userId = Context.UserIdentifier ?? "";
            if (_campaignActiveUsers.TryGetValue(campaignId, out var users))
                users.TryRemove(userId, out _);
            await Clients.Group(GroupName("campaign", campaignId)).UserDisconnected(campaignId, userId);
        }

        public async Task RequestStageSnapshot(string stageId)
        {
            if (string.IsNullOrWhiteSpace(stageId) || !Guid.TryParse(stageId, out var id)) return;

            var cached = await _snapshotCache.GetAsync(stageId);
            if (cached is not null)
            {
                await Clients.Caller.StageSnapshot(stageId, cached);
                return;
            }

            var tokens = await _tokenService.FetchAllTokenInStage(id);
            var walls = await _mapService.GetWalls(id);
            var lights = await _mapService.GetLightSources(id);
            var payload = new StageSnapshotPayload(tokens, walls, lights);
            await _snapshotCache.SetAsync(stageId, payload);
            await Clients.Caller.StageSnapshot(stageId, payload);
        }

        public async Task SendPing(string stageId, float x, float y, string senderName, string senderId)
        {
            if (!string.IsNullOrWhiteSpace(stageId))
                await Clients.Group(GroupName("stage", stageId)).PingReceived(stageId, x, y, senderName, senderId);
        }

        public async Task SendRuler(string stageId, float? fromX, float? fromY, float? toX, float? toY, string senderName, string senderColor)
        {
            if (string.IsNullOrWhiteSpace(stageId)) return;
            var now = Environment.TickCount64;
            var last = _lastRulerTick.GetOrAdd(Context.ConnectionId, 0L);
            if (now - last < 80) return; // ~12 Hz max
            _lastRulerTick[Context.ConnectionId] = now;
            var senderId = Context.UserIdentifier ?? "";
            await Clients.Group(GroupName("stage", stageId)).RulerUpdated(stageId, senderId, senderName, senderColor, fromX, fromY, toX, toY);
        }

        public async Task SendDrawing(string stageId, float[] points, string senderColor)
        {
            if (!string.IsNullOrWhiteSpace(stageId))
            {
                var senderId = Context.UserIdentifier ?? "";
                await Clients.Group(GroupName("stage", stageId)).DrawingReceived(stageId, senderId, senderColor, points);
            }
        }

        public async Task SendSpeaking(string stageId, string tokenId)
        {
            if (!string.IsNullOrWhiteSpace(stageId))
            {
                var userId = Context.UserIdentifier ?? "";
                await Clients.Group(GroupName("stage", stageId)).PlayerSpeaking(stageId, userId, tokenId);
            }
        }

        public async Task SendStoppedSpeaking(string stageId)
        {
            if (!string.IsNullOrWhiteSpace(stageId))
            {
                var userId = Context.UserIdentifier ?? "";
                await Clients.Group(GroupName("stage", stageId)).PlayerStoppedSpeaking(stageId, userId);
            }
        }
    }
}
