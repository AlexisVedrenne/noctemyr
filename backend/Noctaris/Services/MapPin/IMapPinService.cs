using Noctaris.DTOs.MapPin;

namespace Noctaris.Services.MapPinService
{
    public interface IMapPinService
    {
        Task<ICollection<MapPinDto>> FetchAllByStage(Guid stageId, Guid userId);
        /// <summary>Every pin of the campaign, all maps and levels (GM only: the Pins panel).</summary>
        Task<ICollection<MapPinDto>> FetchAllByCampaign(Guid campaignId, Guid userId);
        Task<MapPinDto> Create(CreateMapPinDto dto, Guid authorId, string? originClientId);
        Task<MapPinDto> Update(Guid id, UpdateMapPinDto dto, Guid userId, string? originClientId);
        Task Delete(Guid id, Guid userId, string? originClientId);
        Task SetVisibility(Guid id, bool isVisible, Guid userId, string? originClientId);
        /// <summary>Hidden pins the player just found: near their token (approach) or under their click. Nothing for a GM.</summary>
        Task<ICollection<MapPinDto>> Reveal(Guid stageId, RevealMapPinsDto dto, Guid userId);
        Task LogTrigger(Guid id, Guid userId);
    }
}
