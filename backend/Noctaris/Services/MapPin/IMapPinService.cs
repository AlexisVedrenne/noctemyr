using Noctaris.DTOs.MapPin;

namespace Noctaris.Services.MapPinService
{
    public interface IMapPinService
    {
        Task<ICollection<MapPinDto>> FetchAllByStage(Guid stageId, Guid userId);
        Task<MapPinDto> Create(CreateMapPinDto dto, Guid authorId, string? originClientId);
        Task<MapPinDto> Update(Guid id, UpdateMapPinDto dto, Guid userId, string? originClientId);
        Task Delete(Guid id, Guid userId, string? originClientId);
        Task SetVisibility(Guid id, bool isVisible, Guid userId, string? originClientId);
        Task LogTrigger(Guid id, Guid userId);
    }
}
