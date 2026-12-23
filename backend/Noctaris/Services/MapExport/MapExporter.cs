using System.IO.Compression;
using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;
using Noctaris.Exceptions;
using static Noctaris.Services.MapExport.MapArchive;

namespace Noctaris.Services.MapExport
{
    /// <summary>Writes maps, their levels and their files to a ZIP.</summary>
    public sealed class MapExporter
    {
        private readonly NoctarisContext _context;

        public MapExporter(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<Stream> ExportAsync(Guid campaignId, List<Guid>? mapIds, Guid userId)
        {
            var maps = await _context.Maps
                .Include(m => m.Stages)
                    .ThenInclude(s => s.Walls)
                .Include(m => m.Stages)
                    .ThenInclude(s => s.Roofs)
                .Include(m => m.Stages)
                    .ThenInclude(s => s.LightSources)
                .Include(m => m.Stages)
                    .ThenInclude(s => s.Portals)
                .Where(m => m.Campaign.Id == campaignId)
                .ToListAsync();

            if (mapIds != null && mapIds.Count > 0)
                maps = maps.Where(m => mapIds.Contains(m.Id)).ToList();

            if (maps.Count == 0)
                throw new AppException("Aucune carte à exporter.", 400);

            var allStages = maps.SelectMany(m => m.Stages).ToList();

            var mediaFileIds = allStages
                .SelectMany(s => new[] { s.MediaFileId, s.AmbientAudioFileId })
                .Where(id => id.HasValue)
                .Select(id => id!.Value)
                .Distinct()
                .ToList();

            var mediaFiles = mediaFileIds.Count > 0
                ? await _context.MediaFiles.Where(f => mediaFileIds.Contains(f.Id)).ToListAsync()
                : new List<MediaFile>();

            var memStream = new MemoryStream();
            using (var zip = new ZipArchive(memStream, ZipArchiveMode.Create, leaveOpen: true))
            {
                // manifest.json
                await WriteJson(zip, "manifest.json", new ExportManifest(
                    Version: "1.0",
                    ExportedAt: DateTime.UtcNow,
                    Maps: maps.Select(m => m.Id).ToList()
                ));

                // data/maps.json
                await WriteJson(zip, "data/maps.json", maps.Select(m => new ExportMap(
                    m.Id, m.Name, m.Description, m.GridSize, m.ShowGrid, m.SyncWeather, m.SyncDayNight
                )).ToList());

                // data/stages.json
                await WriteJson(zip, "data/stages.json", maps
                    .SelectMany(m => m.Stages.Select(s => ExportStage.From(s, m.Id)))
                    .ToList());

                // data/walls.json
                await WriteJson(zip, "data/walls.json", allStages
                    .SelectMany(s => s.Walls.Select(w => new ExportWall(
                        w.Id, w.MapStageId, w.X1, w.Y1, w.X2, w.Y2,
                        w.Type, w.IsDoorOpen, w.IsDoorLocked, w.SoundPreset
                    )))
                    .ToList());

                // data/roofs.json
                await WriteJson(zip, "data/roofs.json", allStages
                    .SelectMany(s => s.Roofs.Select(r => new ExportRoof(
                        r.MapStageId, r.Points.Select(pt => new ExportPoint(pt.X, pt.Y)).ToList()
                    )))
                    .ToList());

                // data/lightsources.json
                await WriteJson(zip, "data/lightsources.json", allStages
                    .SelectMany(s => s.LightSources.Select(l => new ExportLight(
                        l.Id, l.MapStageId, l.PositionX, l.PositionY,
                        l.Label, l.ColorHex, l.RangeMeters, l.AttenuationMeters,
                        l.Intensity, l.Animation, l.IsActive, l.AnimationSpeed, l.AnimationIntensity
                    )))
                    .ToList());

                // data/portals.json
                await WriteJson(zip, "data/portals.json", allStages
                    .SelectMany(s => s.Portals.Select(p => new ExportPortal(
                        p.Id, p.SourceStageId, p.TargetStageId,
                        p.PosX, p.PosY, p.TargetX, p.TargetY,
                        p.ReturnPortalId, p.Label, p.Icon
                    )))
                    .ToList());

                // media files + index
                var mediaIndex = new Dictionary<string, ExportMediaRef>();
                foreach (var mf in mediaFiles)
                {
                    if (!File.Exists(mf.Path)) continue;
                    var ext = Path.GetExtension(mf.Path);
                    var entryName = $"media/{mf.Id}{ext}";
                    var entry = zip.CreateEntry(entryName, CompressionLevel.Fastest);
                    await using var entryStream = entry.Open();
                    await using var fs = File.OpenRead(mf.Path);
                    await fs.CopyToAsync(entryStream);
                    mediaIndex[mf.Id.ToString()] = new ExportMediaRef($"{mf.Id}{ext}", mf.MimeType, mf.Name);
                }
                await WriteJson(zip, "media/index.json", mediaIndex);
            }

            memStream.Position = 0;
            return memStream;
        }
    }
}
