using Noctaris.DTOs.MapPin;
using Noctaris.Hubs;

namespace Noctaris.Services.Realtime
{
    // Map pins.
    public sealed partial class RealtimeNotifier
    {
        // A hidden pin is GM-only, even clickable or opening on approach: the server gives it to the
        // player who finds it, at that moment (MapPinService.Reveal).
        public static bool IsPinSentToPlayers(MapPinDto pin) => pin.IsVisibleToPlayers;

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
