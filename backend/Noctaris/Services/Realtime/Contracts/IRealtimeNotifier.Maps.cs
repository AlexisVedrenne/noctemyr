using Noctaris.DTOs.Map;

namespace Noctaris.Services.Realtime
{
    // Maps, their levels, and the fog, light and weather of a level.
    public partial interface IRealtimeNotifier
    {
        Task BroadcastStageCreated(string campaignId,string mapId, MapStageDto stageDto, string originClientId);
        Task BroadcastStageUpdated(string stageId, MapStageDto payload, string originClientId);
        Task BroadcastStageDeleted(string campaignId,string mapId, string stageId, string originClientId);
        Task BroadcastStageActivated(string campaignId, MapStageDto stage, string? originClientId);
        Task BroadcastMapCreated(string campaignId, MapDto payload, string originClientId);
        Task BroadcastMapUpdated(string campaignId, MapDto payload, string originClientId);
        Task BroadcastMapDeleted(string campaignId, string mapId, string originClientId);

        /// <summary>A level changed by the weather / day-night sync of its map: its viewers and the campaign GMs.</summary>
        Task BroadcastLevelSynced(string campaignId, string stageId, MapStageDto payload, string originClientId);
        Task BroadcastFogReset(string stageId);
        Task BroadcastTimeOfDayChanged(string stageId, float timeOfDay, string originClientId);
        Task BroadcastWeatherChanged(string stageId, string weatherType, float intensity, bool soundEnabled, float soundVolume, string originClientId);
    }
}
