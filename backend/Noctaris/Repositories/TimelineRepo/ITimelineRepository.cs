using Noctaris.Entities;

namespace Noctaris.Repositories.TimelineRepo
{
    public interface ITimelineRepository
    {
        Task<ICollection<TimelineEvent>> FetchByWorldAsync(Guid worldId, bool publicOnly = false);
        Task<Dictionary<Guid, int>> CountByWorldsAsync(ICollection<Guid> worldIds, bool publicOnly = false);
        Task<TimelineEvent?> FetchByIdAsync(Guid id);
        Task<TimelineEvent> CreateAsync(TimelineEvent evt);
        Task<TimelineEvent> UpdateAsync(TimelineEvent evt);
        Task DeleteAsync(TimelineEvent evt);
    }
}
