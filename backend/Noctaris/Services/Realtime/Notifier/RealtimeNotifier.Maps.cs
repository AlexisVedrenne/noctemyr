using Noctaris.DTOs.Map;
using Noctaris.Hubs;

namespace Noctaris.Services.Realtime
{
    // Maps, their levels, and the fog, light and weather of a level.
    public sealed partial class RealtimeNotifier
    {
        public Task BroadcastStageCreated(string campaignId,string mapId, MapStageDto stage, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).StageCreated(campaignId, mapId, stage, originClientId);

        public async Task BroadcastStageUpdated(string stageId, MapStageDto payload, string originClientId)
        {
            await _hub.Clients.Group(GroupName("stage", stageId)).StageUpdated(stageId, payload, originClientId);
            await _sight.ReloadAsync(Guid.Parse(stageId));
        }

        public Task BroadcastStageDeleted(string campaignId, string mapId, string stageId, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).StageDeleted(campaignId, mapId, stageId, originClientId);

        public Task BroadcastStageActivated(string campaignId, MapStageDto stage, string? originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).StageActivated(campaignId, stage, originClientId ?? string.Empty);

        public Task BroadcastMapCreated(string campaignId, MapDto payload, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).MapCreated(campaignId, payload, originClientId);

        public async Task BroadcastMapUpdated(string campaignId, MapDto payload, string originClientId)
        {
            await _hub.Clients.Group(GroupName("campaign", campaignId)).MapUpdated(campaignId, payload, originClientId);
            await _sight.ReloadCampaignAsync(Guid.Parse(campaignId));
        }

        public Task BroadcastMapDeleted(string campaignId, string mapId, string originClientId)
            => _hub.Clients.Group(GroupName("campaign", campaignId)).MapDeleted(campaignId, mapId, originClientId);

        // The GMs keep every level of the map up to date even when they look at another one.
        public async Task BroadcastLevelSynced(string campaignId, string stageId, MapStageDto payload, string originClientId)
        {
            await Task.WhenAll(
                _hub.Clients.Group(HubGroups.Stage(stageId)).StageUpdated(stageId, payload, originClientId),
                _hub.Clients.Group(HubGroups.CampaignGm(campaignId)).StageUpdated(stageId, payload, originClientId));
            await _sight.ReloadAsync(Guid.Parse(stageId));
        }

        public Task BroadcastFogReset(string stageId)
            => _hub.Clients.Group(GroupName("stage", stageId)).FogReset(stageId);

        public Task BroadcastTimeOfDayChanged(string stageId, float timeOfDay, string originClientId)
            => _hub.Clients.Group(GroupName("stage", stageId)).TimeOfDayChanged(stageId, timeOfDay, originClientId);

        public Task BroadcastWeatherChanged(string stageId, string weatherType, float intensity, bool soundEnabled, float soundVolume, string originClientId)
            => _hub.Clients.Group(GroupName("stage", stageId)).WeatherChanged(stageId, weatherType, intensity, soundEnabled, soundVolume, originClientId);
    }
}
