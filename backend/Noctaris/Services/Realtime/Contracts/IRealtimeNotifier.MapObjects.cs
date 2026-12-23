using Noctaris.DTOs.Map;

namespace Noctaris.Services.Realtime
{
    // Walls, roofs and lights drawn on a level.
    public partial interface IRealtimeNotifier
    {
        Task BroadcastWallCreated(string stageId, WallDto wall, string originClientId);
        Task BroadcastWallUpdated(string stageId, WallDto wall, string originClientId);
        Task BroadcastWallDeleted(string stageId, string wallId, string originClientId);
        Task BroadcastRoofCreated(string stageId, RoofDto roof, string originClientId);
        Task BroadcastRoofUpdated(string stageId, RoofDto roof, string originClientId);
        Task BroadcastRoofDeleted(string stageId, string roofId, string originClientId);
        Task BroadcastLightCreated(string stageId, LightSourceDto light, string originClientId);
        Task BroadcastLightUpdated(string stageId, LightSourceDto light, string originClientId);
        Task BroadcastLightDeleted(string stageId, string lightId, string originClientId);
    }
}
