using Noctaris.Entities;

namespace Noctaris.Repositories.MapPinRepo
{
    public interface IMapPinRepository
    {
        Task<MapPin?> FetchByIdAsync(Guid id);
        Task<ICollection<MapPin>> FetchAllByStageAsync(Guid stageId);
        /// <summary>Every pin of every level of every map of the campaign.</summary>
        Task<ICollection<MapPin>> FetchAllByCampaignAsync(Guid campaignId);
        Task<MapPin> CreateAsync(MapPin pin);
        Task UpdateAsync(MapPin pin);
        Task DeleteAsync(MapPin pin);
        Task<MapPinTriggerLog?> GetTriggerLogAsync(Guid pinId, Guid userId);
        Task UpsertTriggerLogAsync(MapPinTriggerLog log);
    }
}
