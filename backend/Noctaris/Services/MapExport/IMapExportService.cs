using Noctaris.DTOs.Map;

namespace Noctaris.Services.MapExport
{
    public interface IMapExportService
    {
        Task<Stream> ExportAsync(Guid campaignId, List<Guid>? mapIds, Guid userId);
        Task<MapImportResultDto> ImportAsync(Guid targetCampaignId, IFormFile zipFile, Guid userId);
    }
}
