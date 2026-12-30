using System.Collections.Concurrent;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Noctaris.DTOs.Combat;
using Noctaris.DTOs.CharacterNote;
using Noctaris.DTOs.Condition;
using Noctaris.DTOs.Inventory;
using Noctaris.DTOs.Map;
using Noctaris.DTOs.MapPin;
using Noctaris.DTOs.Playlist;
using Noctaris.Services.Access;
using Noctaris.Services.CharacterService;
using Noctaris.Services.MapService;
using Noctaris.Services.Realtime;
using Noctaris.Services.Sight;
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
        // Fiche propre au token (perso non lié). sheetData null = le token repasse sur la fiche du perso.
        Task TokenSheetUpdated(string stageId, string tokenId, string? sheetData, string originClientId, PublicSheetDto? publicSheet);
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
        // Settings of the campaign's game system (generic: stats, gauges, dice) changed by the GM.
        Task GameSystemConfigChanged(string campaignId, string config, string originClientId);
        // Members, roles, colours or pronouns changed: clients reload the player list.
        Task CampaignPlayersChanged(string campaignId);
        // Sent to a user removed from the campaign, just before their connections to it are closed.
        Task CampaignAccessRevoked(string campaignId);
        // Sent to a member whose role changed, just before their connections to the campaign are closed:
        // the client reconnects at once and rejoins with the new role.
        Task CampaignRoleChanged(string campaignId);
        //Journal
        Task JournalEntryCreated(string campaignId, JournalEntryDto entry, string originClientId);
        Task JournalEntryUpdated(string campaignId, JournalEntryDto entry, string originClientId);
        Task JournalEntryDeleted(string campaignId, string entryId, string originClientId);
        //Character notes (private ones: GMs + their author only)
        Task CharacterNoteSaved(string campaignId, CharacterNoteDto note, string originClientId);
        Task CharacterNoteDeleted(string campaignId, string characterId, string noteId, string originClientId);
        //MapPin
        Task MapPinCreated(string stageId, MapPinDto pin, string originClientId);
        Task MapPinUpdated(string stageId, MapPinDto pin, string originClientId);
        Task MapPinDeleted(string stageId, string pinId, string originClientId);
        Task MapPinVisibilityChanged(string stageId, string pinId, bool isVisible, string originClientId);
        //Fog
        Task FogReset(string stageId);
        //Ping (kind: ping | alert | focus — focus = GM only, every map centres on it)
        Task PingReceived(string stageId, float x, float y, string senderName, string senderId, string kind);
        //Live cursor (ephemeral). x / y null = the cursor left the map.
        Task CursorMoved(string stageId, string userId, float? x, float? y);
        //Condition
        Task ConditionAdded(string stageId, string tokenId, TokenConditionDto condition, string originClientId);
        Task ConditionRemoved(string stageId, string tokenId, string conditionId, string originClientId);
        // Condition definitions are shared by every campaign: sent to all connections.
        Task ConditionDefinitionSaved(ConditionDefinitionDto definition);
        Task ConditionDefinitionDeleted(string definitionId);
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
        //Roof
        Task RoofCreated(string stageId, RoofDto roof, string originClientId);
        Task RoofUpdated(string stageId, RoofDto roof, string originClientId);
        Task RoofDeleted(string stageId, string roofId, string originClientId);
        //LightSource
        Task LightCreated(string stageId, LightSourceDto light, string originClientId);
        Task LightUpdated(string stageId, LightSourceDto light, string originClientId);
        Task LightDeleted(string stageId, string lightId, string originClientId);
        Task TimeOfDayChanged(string stageId, float timeOfDay, string originClientId);
        //Playlist
        Task PlaylistPlay(string campaignId, PlaylistTrackDto track, bool loopTrack, bool loopPlaylist, string originClientId);
        Task PlaylistStop(string campaignId, string originClientId);
        Task PlaylistLoopsChanged(string campaignId, bool loopTrack, bool loopPlaylist, string originClientId);
        //Weather
        Task WeatherChanged(string stageId, string weatherType, float intensity, bool soundEnabled, float soundVolume, string originClientId);
        //Ruler (ephemeral)
        Task RulerUpdated(string stageId, string senderId, string senderName, string senderColor, float? fromX, float? fromY, float? toX, float? toY);
        //Drawing (ephemeral)
        Task DrawingReceived(string stageId, string senderId, string senderColor, float[] points);
        //Presence
        Task UserConnected(string campaignId, string userId);
        Task UserDisconnected(string campaignId, string userId);
        /// <summary>The account was disabled or deleted: the client signs out (its connections are then closed).</summary>
        Task AccountDisabled();
        Task ConnectedUsersSnapshot(string campaignId, IEnumerable<string> userIds);
        //Speaking
        // level: 1 soft, 2 normal, 3 loud (the ring follows the voice)
        Task PlayerSpeaking(string stageId, string userId, string tokenId, int level);
        Task PlayerStoppedSpeaking(string stageId, string userId);
    }

    [Authorize]
    public sealed class GameHub : Hub<IGameClient>
    {
        private static readonly ConcurrentDictionary<string, long> _lastRulerTick = new();
        private static readonly ConcurrentDictionary<string, long> _lastCursorTick = new();
        private static readonly ConcurrentDictionary<string, long> _lastPingTick = new();
        private static readonly HashSet<string> PingKinds = ["ping", "alert", "focus"];
        private static readonly ConcurrentDictionary<string, long> _lastSpeakingTick = new();
        // connectionId -> level it is speaking on: the server says "stopped" when it leaves or drops.
        private static readonly ConcurrentDictionary<string, string> _speakingStage = new();
        private static readonly ConcurrentDictionary<string, string> _connectionCampaign = new();
        // campaignId -> userId -> connectionIds. Several tabs = several connections: the user only
        // goes offline when the last one leaves. Each inner dictionary is locked while changed.
        private static readonly ConcurrentDictionary<string, ConcurrentDictionary<string, HashSet<string>>> _campaignActiveUsers = new();
        // connectionId -> (stageId -> isGameMaster). Cache of stages this connection is authorized on.
        private static readonly ConcurrentDictionary<string, ConcurrentDictionary<Guid, bool>> _connectionStages = new();
        // connectionId -> context, so a disabled account's open connections can be closed from outside the hub.
        private static readonly ConcurrentDictionary<string, HubCallerContext> _contexts = new();

        /// <summary>
        /// Closes the user's connections joined to the campaign: they leave every group (campaign, levels, GM
        /// sub-groups). On reconnection the hub checks membership and role again.
        /// </summary>
        public static void AbortCampaignConnections(string campaignId, string userId)
        {
            foreach (var (connectionId, joined) in _connectionCampaign)
            {
                if (joined == campaignId && _contexts.TryGetValue(connectionId, out var ctx) && ctx.UserIdentifier == userId)
                    ctx.Abort();
            }
        }

        /// <summary>Closes every open connection of the user (JWT is only checked at connect time).</summary>
        public static void AbortUserConnections(string userId)
        {
            foreach (var ctx in _contexts.Values.Where(c => c.UserIdentifier == userId))
                ctx.Abort();
        }

        private readonly ITokenService _tokenService;
        private readonly IWallService _wallService;
        private readonly ILightService _lightService;
        private readonly IStageSnapshotCache _snapshotCache;
        private readonly ICampaignAccessService _access;
        private readonly PlayersViews _playersViews;
        private readonly StageSight _sight;

        public GameHub(ITokenService tokenService, IWallService wallService, ILightService lightService, IStageSnapshotCache snapshotCache, ICampaignAccessService access, PlayersViews playersViews, StageSight sight)
        {
            _sight = sight;
            _playersViews = playersViews;
            _tokenService = tokenService;
            _wallService = wallService;
            _lightService = lightService;
            _snapshotCache = snapshotCache;
            _access = access;
        }

        public override async Task OnConnectedAsync()
        {
            var userId = Context.UserIdentifier;
            if (!string.IsNullOrEmpty(userId))
                await Groups.AddToGroupAsync(Context.ConnectionId, HubGroups.User(userId));
            _contexts[Context.ConnectionId] = Context;
            await base.OnConnectedAsync();
        }

        public override async Task OnDisconnectedAsync(Exception? exception)
        {
            _lastRulerTick.TryRemove(Context.ConnectionId, out _);
            _lastCursorTick.TryRemove(Context.ConnectionId, out _);
            _lastPingTick.TryRemove(Context.ConnectionId, out _);
            _lastSpeakingTick.TryRemove(Context.ConnectionId, out _);
            // Dropped while speaking: the ring must not spin forever on the others' screens.
            if (_speakingStage.TryRemove(Context.ConnectionId, out var speakingOn))
                await Clients.OthersInGroup(HubGroups.Stage(speakingOn)).PlayerStoppedSpeaking(speakingOn, Context.UserIdentifier ?? "");
            // The live cursor of this connection disappears from every level it was on.
            if (_connectionStages.TryRemove(Context.ConnectionId, out var stagesSeen))
            {
                var leaver = Context.UserIdentifier ?? "";
                foreach (var stage in stagesSeen.Keys)
                {
                    await Clients.OthersInGroup(HubGroups.Stage(stage.ToString())).CursorMoved(stage.ToString(), leaver, null, null);
                    if (TryGetUserId(out var viewerId)) await _sight.LeaveAsync(stage, viewerId, Context.ConnectionId);
                }
            }
            _contexts.TryRemove(Context.ConnectionId, out _);
            if (_connectionCampaign.TryRemove(Context.ConnectionId, out var campaignId))
            {
                var userId = Context.UserIdentifier ?? "";
                if (RemovePresence(campaignId, userId, Context.ConnectionId))
                    await Clients.Group(HubGroups.Campaign(campaignId)).UserDisconnected(campaignId, userId);
            }
            await base.OnDisconnectedAsync(exception);
        }

        public async Task JoinStage(string stageId)
        {
            var isGm = await AuthorizeStageAsync(stageId)
                ?? throw new HubException("Accès refusé à cette scène.");
            await Groups.AddToGroupAsync(Context.ConnectionId, HubGroups.Stage(stageId));
            await Groups.AddToGroupAsync(Context.ConnectionId, isGm ? HubGroups.StageGm(stageId) : HubGroups.StagePlayers(stageId));
            if (isGm || !Guid.TryParse(stageId, out var id) || !TryGetUserId(out var userId)) return;
            await Groups.AddToGroupAsync(Context.ConnectionId, HubGroups.StagePlayer(id, userId));
            await _sight.JoinAsync(id, userId, Context.ConnectionId);
        }

        public async Task LeaveStage(string stageId)
        {
            if (string.IsNullOrWhiteSpace(stageId)) return;
            if (Guid.TryParse(stageId, out var id) && _connectionStages.TryGetValue(Context.ConnectionId, out var stages)
                && stages.TryRemove(id, out _))
            {
                // Leaving the level takes the live cursor away from the others' screens.
                await Clients.OthersInGroup(HubGroups.Stage(stageId)).CursorMoved(stageId, Context.UserIdentifier ?? "", null, null);
            }
            if (_speakingStage.TryGetValue(Context.ConnectionId, out var speakingOn) && speakingOn == stageId
                && _speakingStage.TryRemove(Context.ConnectionId, out _))
                await Clients.OthersInGroup(HubGroups.Stage(stageId)).PlayerStoppedSpeaking(stageId, Context.UserIdentifier ?? "");
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, HubGroups.Stage(stageId));
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, HubGroups.StageGm(stageId));
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, HubGroups.StagePlayers(stageId));
            if (!Guid.TryParse(stageId, out var left) || !TryGetUserId(out var userId)) return;
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, HubGroups.StagePlayer(left, userId));
            await _sight.LeaveAsync(left, userId, Context.ConnectionId);
        }

        public async Task JoinCampaign(string campaignId)
        {
            if (!Guid.TryParse(campaignId, out var id) || !TryGetUserId(out var userGuid)
                || !await _access.IsMemberAsync(id, userGuid))
                throw new HubException("Accès refusé à cette campagne.");

            var isGm = await _access.IsGameMasterAsync(id, userGuid);
            _connectionCampaign[Context.ConnectionId] = campaignId;
            await Groups.AddToGroupAsync(Context.ConnectionId, HubGroups.Campaign(campaignId));
            await Groups.AddToGroupAsync(Context.ConnectionId, isGm ? HubGroups.CampaignGm(campaignId) : HubGroups.CampaignPlayers(campaignId));

            var userId = Context.UserIdentifier ?? "";
            var users = _campaignActiveUsers.GetOrAdd(campaignId, _ => new ConcurrentDictionary<string, HashSet<string>>());
            // Add the caller first: the snapshot it receives must include itself
            // (UserConnected only goes to the others).
            List<string> snapshot;
            lock (users)
            {
                users.GetOrAdd(userId, _ => new HashSet<string>()).Add(Context.ConnectionId);
                snapshot = users.Keys.ToList();
            }
            await Clients.Caller.ConnectedUsersSnapshot(campaignId, snapshot);
            await Clients.OthersInGroup(HubGroups.Campaign(campaignId)).UserConnected(campaignId, userId);
        }

        public async Task LeaveCampaign(string campaignId)
        {
            if (string.IsNullOrWhiteSpace(campaignId)) return;
            _connectionCampaign.TryRemove(Context.ConnectionId, out _);
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, HubGroups.Campaign(campaignId));
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, HubGroups.CampaignGm(campaignId));
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, HubGroups.CampaignPlayers(campaignId));
            var userId = Context.UserIdentifier ?? "";
            if (RemovePresence(campaignId, userId, Context.ConnectionId))
                await Clients.Group(HubGroups.Campaign(campaignId)).UserDisconnected(campaignId, userId);
        }

        /// <summary>Drops one connection of the user; true when it was their last one (now offline).</summary>
        private static bool RemovePresence(string campaignId, string userId, string connectionId)
        {
            if (!_campaignActiveUsers.TryGetValue(campaignId, out var users)) return false;
            lock (users)
            {
                if (!users.TryGetValue(userId, out var connections)) return false;
                connections.Remove(connectionId);
                if (connections.Count > 0) return false;
                users.TryRemove(userId, out _);
                return true;
            }
        }

        public async Task RequestStageSnapshot(string stageId)
        {
            if (await AuthorizeStageAsync(stageId) is not bool isGm)
                throw new HubException("Accès refusé à cette scène.");
            var id = Guid.Parse(stageId);

            var payload = await _snapshotCache.GetAsync(stageId);
            if (payload is null)
            {
                payload = new StageSnapshotPayload(await _tokenService.FetchAllTokenInStage(id),
                    await _wallService.GetWalls(id), await _lightService.GetLightSources(id));
                await _snapshotCache.SetAsync(stageId, payload);
            }
            if (isGm) await Clients.Caller.StageSnapshot(stageId, payload);
            // A player: their view of the tokens, and only those in sight.
            else if (await _access.GetCampaignIdForStageAsync(id) is Guid campaignId && TryGetUserId(out var userId))
                await _sight.SendVisibleAsync(id, userId, await _playersViews.ForViewerAsync(campaignId, payload.Tokens, isGm),
                    seen => Clients.Caller.StageSnapshot(stageId, payload with { Tokens = seen }));
        }

        /// <summary>
        /// Ping on the level: "ping", "alert" or "focus" (every screen centres on it, GM only: a player's
        /// focus becomes a plain ping). The sender is always the authenticated identity. At most one every 250 ms.
        /// </summary>
        public async Task SendPing(string stageId, float x, float y, string kind)
        {
            var now = Environment.TickCount64;
            if (now - _lastPingTick.GetOrAdd(Context.ConnectionId, 0L) < 250) return;
            _lastPingTick[Context.ConnectionId] = now;
            var isGm = await AuthorizeStageAsync(stageId);
            if (isGm is null) return;
            if (!PingKinds.Contains(kind ?? "") || (kind == "focus" && isGm != true)) kind = "ping";
            var userId = Context.UserIdentifier ?? "";
            var name = Context.User?.Identity?.Name ?? "";
            await Clients.Group(HubGroups.Stage(stageId)).PingReceived(stageId, x, y, name, userId, kind!);
        }

        /// <summary>
        /// Live cursor on the level, sent to the others (~33 Hz max per connection; clients send at 20 Hz,
        /// the margin absorbs network jitter). Null coordinates = the cursor left the map: always forwarded
        /// and not counted, otherwise it would linger on the other screens or swallow the next move.
        /// </summary>
        public async Task SendCursor(string stageId, float? x, float? y)
        {
            var isClear = x is null || y is null;
            if (!isClear)
            {
                var now = Environment.TickCount64;
                if (now - _lastCursorTick.GetOrAdd(Context.ConnectionId, 0L) < 30) return;
                _lastCursorTick[Context.ConnectionId] = now;
            }
            if (await AuthorizeStageAsync(stageId) is null) return;
            await Clients.OthersInGroup(HubGroups.Stage(stageId))
                .CursorMoved(stageId, Context.UserIdentifier ?? "", isClear ? null : x, isClear ? null : y);
        }

        public async Task SendRuler(string stageId, float? fromX, float? fromY, float? toX, float? toY, string senderName, string senderColor)
        {
            // ~12 Hz max while measuring; the clear (null coordinates) always goes through,
            // otherwise the ruler would linger on the other screens.
            var isClear = fromX is null || fromY is null || toX is null || toY is null;
            var now = Environment.TickCount64;
            var last = _lastRulerTick.GetOrAdd(Context.ConnectionId, 0L);
            if (!isClear && now - last < 80) return;
            _lastRulerTick[Context.ConnectionId] = now;
            if (await AuthorizeStageAsync(stageId) is null) return;
            var senderId = Context.UserIdentifier ?? "";
            var name = Context.User?.Identity?.Name ?? senderName;
            await Clients.Group(HubGroups.Stage(stageId)).RulerUpdated(stageId, senderId, name, senderColor, fromX, fromY, toX, toY);
        }

        public async Task SendDrawing(string stageId, float[] points, string senderColor)
        {
            if (await AuthorizeStageAsync(stageId) is null) return;
            var senderId = Context.UserIdentifier ?? "";
            await Clients.Group(HubGroups.Stage(stageId)).DrawingReceived(stageId, senderId, senderColor, points);
        }

        /// <summary>
        /// The caller speaks on the level (or its token / voice level changed). At most one every 100 ms per
        /// connection (clients send at most every 150 ms); level clamped to 1..3. The stop is never limited.
        /// </summary>
        public async Task SendSpeaking(string stageId, string tokenId, int level)
        {
            var now = Environment.TickCount64;
            if (now - _lastSpeakingTick.GetOrAdd(Context.ConnectionId, 0L) < 100) return;
            _lastSpeakingTick[Context.ConnectionId] = now;
            if (await AuthorizeStageAsync(stageId) is null) return;
            _speakingStage[Context.ConnectionId] = stageId;
            var userId = Context.UserIdentifier ?? "";
            await Clients.Group(HubGroups.Stage(stageId)).PlayerSpeaking(stageId, userId, tokenId ?? "", Math.Clamp(level, 1, 3));
        }

        public async Task SendStoppedSpeaking(string stageId)
        {
            if (await AuthorizeStageAsync(stageId) is null) return;
            _speakingStage.TryRemove(Context.ConnectionId, out _);
            var userId = Context.UserIdentifier ?? "";
            await Clients.Group(HubGroups.Stage(stageId)).PlayerStoppedSpeaking(stageId, userId);
        }

        /// <summary>
        /// Returns whether the caller is GM on the stage's campaign, or null if they have no access.
        /// Cached per connection: only the first call per stage hits the database.
        /// </summary>
        private async Task<bool?> AuthorizeStageAsync(string stageId)
        {
            if (!Guid.TryParse(stageId, out var id) || !TryGetUserId(out var userId)) return null;

            var stages = _connectionStages.GetOrAdd(Context.ConnectionId, _ => new ConcurrentDictionary<Guid, bool>());
            if (stages.TryGetValue(id, out var cachedIsGm)) return cachedIsGm;

            var campaignId = await _access.GetCampaignIdForStageAsync(id);
            if (campaignId is null || !await _access.IsMemberAsync(campaignId.Value, userId)) return null;

            var isGm = await _access.IsGameMasterAsync(campaignId.Value, userId);
            stages[id] = isGm;
            return isGm;
        }

        private bool TryGetUserId(out Guid userId) => Guid.TryParse(Context.UserIdentifier, out userId);
    }
}
