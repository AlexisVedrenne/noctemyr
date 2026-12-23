using Noctaris.DTOs.MapPin;

namespace Noctaris.Services.Realtime
{
    // Map pins.
    public partial interface IRealtimeNotifier
    {
        Task BroadcastMapPinCreated(string stageId, MapPinDto pin, string originClientId);
        Task BroadcastMapPinUpdated(string stageId, MapPinDto pin, string originClientId);
        Task BroadcastMapPinDeleted(string stageId, string pinId, string originClientId);
        Task BroadcastMapPinVisibilityChanged(string stageId, MapPinDto pin, string originClientId);
    }
}
