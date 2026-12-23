using Noctaris.DTOs.MapPin;
using Noctaris.Hubs;

namespace Noctaris.Services.Realtime
{
    // Map pins.
    public sealed partial class RealtimeNotifier
    {
        // Hidden, non-interactive pins (GM notes) are GM-only.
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
    }
}
