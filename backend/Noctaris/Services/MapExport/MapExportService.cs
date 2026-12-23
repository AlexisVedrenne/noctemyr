using Noctaris.DTOs.Map;

namespace Noctaris.Services.MapExport
{
    /// <summary>
    /// Map export / import (ZIP). Deliberate exception to the repository pattern: it reads and writes
    /// NoctarisContext directly. The import is one DB transaction spanning maps, stages, media folders and
    /// files, walls, lights and portals (two passes for ReturnPortalId), with GUID remapping between them;
    /// split across ~6 repositories, each saving on its own, that transaction would have to leak through
    /// every repository API. The export is the read-side mirror of the same graph.
    /// </summary>
    public class MapExportService : IMapExportService
    {
        private readonly MapExporter _exporter;
        private readonly MapImporter _importer;

        public MapExportService(MapExporter exporter, MapImporter importer)
        {
            _exporter = exporter;
            _importer = importer;
        }

        public Task<Stream> ExportAsync(Guid campaignId, List<Guid>? mapIds, Guid userId)
            => _exporter.ExportAsync(campaignId, mapIds, userId);

        public Task<MapImportResultDto> ImportAsync(Guid targetCampaignId, IFormFile zipFile, Guid userId)
            => _importer.ImportAsync(targetCampaignId, zipFile, userId);
    }
}
