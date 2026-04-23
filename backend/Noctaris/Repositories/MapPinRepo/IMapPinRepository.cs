using Noctaris.Entities;

namespace Noctaris.Repositories.MapPinRepo
{
    public interface IMapPinRepository
    {
        Task<MapPin?> FetchByIdAsync(Guid id);
        Task<ICollection<MapPin>> FetchAllByStageAsync(Guid stageId);
        Task<MapPin> CreateAsync(MapPin pin);
        Task UpdateAsync(MapPin pin);
        Task DeleteAsync(MapPin pin);
        Task<MapPinTriggerLog?> GetTriggerLogAsync(Guid pinId, Guid userId);
        Task UpsertTriggerLogAsync(MapPinTriggerLog log);
    }
}
