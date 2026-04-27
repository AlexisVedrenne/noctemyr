using Noctaris.DTOs.World;

namespace Noctaris.Services.Timeline
{
    public interface ITimelineService
    {
        Task<ICollection<TimelineEventDto>> FetchByWorldAsync(Guid worldId, bool isOwner);
        Task<TimelineEventDto> CreateAsync(CreateTimelineEventDto dto, Guid requestingUserId);
        Task<TimelineEventDto> UpdateAsync(Guid worldId, UpdateTimelineEventDto dto, Guid requestingUserId);
        Task DeleteAsync(Guid worldId, Guid eventId, Guid requestingUserId);
    }
}
