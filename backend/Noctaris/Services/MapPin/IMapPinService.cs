using Noctaris.DTOs.MapPin;

namespace Noctaris.Services.MapPinService
{
    public interface IMapPinService
    {
        Task<ICollection<MapPinDto>> FetchAllByStage(Guid stageId);
        Task<MapPinDto> Create(CreateMapPinDto dto, Guid authorId, string? originClientId);
        Task<MapPinDto> Update(Guid id, UpdateMapPinDto dto, string? originClientId);
        Task Delete(Guid id, string? originClientId);
        Task SetVisibility(Guid id, bool isVisible, string? originClientId);
        Task LogTrigger(Guid id, Guid userId);
    }
}
