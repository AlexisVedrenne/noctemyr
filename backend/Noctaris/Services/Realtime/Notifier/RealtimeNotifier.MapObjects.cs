using Noctaris.DTOs.Map;

namespace Noctaris.Services.Realtime
{
    // Walls, roofs and lights drawn on a level.
    public sealed partial class RealtimeNotifier
    {
        public async Task BroadcastWallCreated(string stageId, WallDto wall, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await _hub.Clients.Group(GroupName("stage", stageId)).WallCreated(stageId, wall, originClientId);
            await _sight.WallChangedAsync(stageId, wall);
        }

        public async Task BroadcastWallUpdated(string stageId, WallDto wall, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await _hub.Clients.Group(GroupName("stage", stageId)).WallUpdated(stageId, wall, originClientId);
            await _sight.WallChangedAsync(stageId, wall);
        }

        public async Task BroadcastWallDeleted(string stageId, string wallId, string originClientId)
        {
            await _snapshotCache.InvalidateAsync(stageId);
            await _hub.Clients.Group(GroupName("stage", stageId)).WallDeleted(stageId, wallId, originClientId);
            await _sight.WallRemovedAsync(stageId, Guid.Parse(wallId));
        }

        // Roofs are not in the stage snapshot: no cache to clear.
        public Task BroadcastRoofCreated(string stageId, RoofDto roof, string originClientId)
            => _hub.Clients.Group(GroupName("stage", stageId)).RoofCreated(stageId, roof, originClientId);

        public Task BroadcastRoofUpdated(string stageId, RoofDto roof, string originClientId)
            => _hub.Clients.Group(GroupName("stage", stageId)).RoofUpdated(stageId, roof, originClientId);

        public Task BroadcastRoofDeleted(string stageId, string roofId, string originClientId)
            => _hub.Clients.Group(GroupName("stage", stageId)).RoofDeleted(stageId, roofId, originClientId);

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
    }
}
