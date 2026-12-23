using System.IO.Compression;
using Noctaris.Data;
using Noctaris.DTOs.Map;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Helpers;
using static Noctaris.Services.MapExport.MapArchive;

namespace Noctaris.Services.MapExport
{
    /// <summary>Creates maps from an exported ZIP, with new ids everywhere, in one transaction.</summary>
    public sealed class MapImporter
    {
        private readonly NoctarisContext _context;
        private readonly IWebHostEnvironment _env;

        public MapImporter(NoctarisContext context, IWebHostEnvironment env)
        {
            _context = context;
            _env = env;
        }

        public async Task<MapImportResultDto> ImportAsync(Guid targetCampaignId, IFormFile zipFile, Guid userId)
        {
            var campaign = await _context.Campaigns.FindAsync(targetCampaignId)
                ?? throw new AppException("Campagne introuvable.", 404);

            var warnings = new List<string>();

            using var zipStream = zipFile.OpenReadStream();
            ZipArchive zipArchive;
            try { zipArchive = new ZipArchive(zipStream, ZipArchiveMode.Read); }
            // Not a ZIP (or truncated): InvalidDataException, or ArgumentOutOfRange for files too short to hold a ZIP footer.
            catch (Exception e) when (e is InvalidDataException or ArgumentOutOfRangeException)
            {
                throw new AppException("Archive ZIP invalide ou corrompue.", 400);
            }
            using var zip = zipArchive;

            // Parse manifest
            var manifest = await ReadJson<ExportManifest>(zip, "manifest.json")
                ?? throw new AppException("manifest.json manquant dans l'archive.");
            if (manifest.Version != "1.0")
                throw new AppException($"Version d'export '{manifest.Version}' incompatible (attendu: 1.0).");

            // Parse data files
            var mapsRaw    = await ReadJson<List<ExportMap>>(zip, "data/maps.json") ?? [];
            var stagesRaw  = await ReadJson<List<ExportStage>>(zip, "data/stages.json") ?? [];
            var wallsRaw   = await ReadJson<List<ExportWall>>(zip, "data/walls.json") ?? [];
            // Absent from archives made before roofs existed.
            var roofsRaw   = await ReadJson<List<ExportRoof>>(zip, "data/roofs.json") ?? [];
            var lightsRaw  = await ReadJson<List<ExportLight>>(zip, "data/lightsources.json") ?? [];
            var portalsRaw = await ReadJson<List<ExportPortal>>(zip, "data/portals.json") ?? [];
            var mediaIndex = await ReadJson<Dictionary<string, ExportMediaRef>>(zip, "media/index.json") ?? [];

            // All-or-nothing: one transaction for the DB, and the media folders written to disk
            // are deleted if anything fails (otherwise a bad archive leaves half-imported maps).
            var createdDirs = new List<string>();
            var mediaCount = 0;
            await using var tx = await _context.Database.BeginTransactionAsync();
            try
            {
                // Create maps, their folders, media files and stages
                var mediaRemap = new Dictionary<Guid, Guid>();
                var stageRemap = new Dictionary<Guid, Guid>();

                foreach (var rawMap in mapsRaw)
                {
                    var newMapId = Guid.NewGuid();

                    // Collect media IDs needed by this map's stages (skip already processed ones)
                    var mapStages = stagesRaw.Where(s => s.MapId == rawMap.Id).ToList();
                    var pendingMediaIds = mapStages
                        .SelectMany(s => new[] { s.MediaFileId, s.AmbientAudioFileId })
                        .Where(id => id.HasValue)
                        .Select(id => id!.Value)
                        .Where(id => !mediaRemap.ContainsKey(id))
                        .Distinct()
                        .ToList();

                    // Create a folder linked to the Map entity so it appears in the stage config picker
                    var mapFolderId = Guid.NewGuid();
                    var mapFolder = new MediaFolder
                    {
                        Id = mapFolderId,
                        Name = rawMap.Name,
                        CreatedById = userId,
                    };
                    _context.MediaFolders.Add(mapFolder);
                    _context.MediaLinks.Add(new MediaLink
                    {
                        FolderId = mapFolderId,
                        TargetType = "Map",
                        TargetId = newMapId,
                        Folder = mapFolder,
                    });

                    // Write media files for this map to disk
                    var folderDir = Path.Combine(_env.ContentRootPath, "uploads", mapFolderId.ToString());
                    Directory.CreateDirectory(folderDir);
                    createdDirs.Add(folderDir);

                    mediaCount += await ImportMediaAsync(zip, mediaIndex, pendingMediaIds, mediaRemap, mapFolderId, folderDir, userId);

                    // Create Map entity
                    var newMap = new Map
                    {
                        Id = newMapId,
                        Name = rawMap.Name,
                        Description = rawMap.Description ?? string.Empty,
                        GridSize = rawMap.GridSize,
                        ShowGrid = rawMap.ShowGrid,
                        SyncWeather = rawMap.SyncWeather,
                        SyncDayNight = rawMap.SyncDayNight,
                        Campaign = campaign,
                    };
                    _context.Maps.Add(newMap);

                    // Create stages
                    foreach (var rawStage in mapStages)
                    {
                        var newStageId = Guid.NewGuid();
                        stageRemap[rawStage.Id] = newStageId;

                        _context.MapStages.Add(rawStage.ToEntity(newStageId, newMap, mediaRemap));
                    }
                }
                await _context.SaveChangesAsync();

                AddWalls(wallsRaw, stageRemap);
                AddRoofs(roofsRaw, stageRemap);
                AddLights(lightsRaw, stageRemap);
                await _context.SaveChangesAsync();

                await AddPortalsAsync(portalsRaw, stageRemap, warnings);

                await tx.CommitAsync();
            }
            catch
            {
                await tx.RollbackAsync();
                foreach (var dir in createdDirs)
                {
                    try { Directory.Delete(dir, recursive: true); } catch (IOException) { /* best effort */ }
                }
                throw;
            }

            return new MapImportResultDto(
                MapsImported: mapsRaw.Count,
                StagesImported: stagesRaw.Count,
                WallsImported: wallsRaw.Count,
                RoofsImported: roofsRaw.Count,
                LightsImported: lightsRaw.Count,
                MediaFilesImported: mediaCount,
                Warnings: warnings
            );
        }

        /// <summary>Copies the files of a map's levels to its folder; returns how many.</summary>
        private async Task<int> ImportMediaAsync(ZipArchive zip, Dictionary<string, ExportMediaRef> mediaIndex, List<Guid> pendingMediaIds,
            Dictionary<Guid, Guid> mediaRemap, Guid mapFolderId, string folderDir, Guid userId)
        {
            var count = 0;
            foreach (var oldMediaId in pendingMediaIds)
            {
                if (!mediaIndex.TryGetValue(oldMediaId.ToString(), out var mediaRef)) continue;
                var zipEntry = zip.GetEntry($"media/{mediaRef.Filename}");
                if (zipEntry == null) continue;

                var newId = Guid.NewGuid();
                var ext = Path.GetExtension(mediaRef.Filename);
                var destPath = Path.Combine(folderDir, $"{newId}{ext}");

                // Write file
                {
                    using var es = zipEntry.Open();
                    await using var fs = File.Create(destPath);
                    await es.CopyToAsync(fs);
                }

                // Generate thumbnail for images
                if (mediaRef.MimeType.StartsWith("image/", StringComparison.OrdinalIgnoreCase))
                {
                    try
                    {
                        var thumbPath = Path.Combine(folderDir, $"{newId}_thumbnail{ext}");
                        await ImageProcessing.CreateThumbnailAsync(destPath, thumbPath);
                    }
                    catch { /* non-fatal */ }
                }

                _context.MediaFiles.Add(new MediaFile
                {
                    Id = newId,
                    Name = mediaRef.Name,
                    Path = destPath,
                    MimeType = mediaRef.MimeType,
                    Size = zipEntry.Length,
                    FolderId = mapFolderId,
                    UploadedById = userId,
                    IsActive = true,
                });
                mediaRemap[oldMediaId] = newId;
                count++;
            }
            return count;
        }

        private void AddWalls(List<ExportWall> wallsRaw, Dictionary<Guid, Guid> stageRemap)
        {
            foreach (var w in wallsRaw)
            {
                if (!stageRemap.TryGetValue(w.MapStageId, out var newStageId)) continue;
                _context.Walls.Add(new Wall
                {
                    MapStageId = newStageId,
                    X1 = w.X1, Y1 = w.Y1, X2 = w.X2, Y2 = w.Y2,
                    Type = w.Type,
                    IsDoorOpen = w.IsDoorOpen,
                    IsDoorLocked = w.IsDoorLocked,
                    SoundPreset = w.SoundPreset,
                });
            }
        }

        /// <summary>Same limits as the API.</summary>
        private void AddRoofs(List<ExportRoof> roofsRaw, Dictionary<Guid, Guid> stageRemap)
        {
            foreach (var r in roofsRaw)
            {
                if (!stageRemap.TryGetValue(r.MapStageId, out var newStageId)) continue;
                if (r.Points is null || r.Points.Count < Noctaris.Services.MapService.RoofService.MinPoints || r.Points.Count > Noctaris.Services.MapService.RoofService.MaxPoints) continue;
                _context.Roofs.Add(new Roof
                {
                    MapStageId = newStageId,
                    Points = r.Points.Select(pt => new RoofPoint { X = pt.X, Y = pt.Y }).ToList(),
                });
            }
        }

        private void AddLights(List<ExportLight> lightsRaw, Dictionary<Guid, Guid> stageRemap)
        {
            foreach (var l in lightsRaw)
            {
                if (!stageRemap.TryGetValue(l.MapStageId, out var newStageId)) continue;
                _context.LightSources.Add(new LightSource
                {
                    MapStageId = newStageId,
                    PositionX = l.PositionX,
                    PositionY = l.PositionY,
                    Label = l.Label,
                    ColorHex = l.ColorHex,
                    RangeMeters = l.RangeMeters,
                    AttenuationMeters = l.AttenuationMeters,
                    Intensity = l.Intensity,
                    Animation = l.Animation,
                    // Older archives: normal speed and strength.
                    AnimationSpeed = Math.Clamp(l.AnimationSpeed ?? 0.5f, 0f, 1f),
                    AnimationIntensity = Math.Clamp(l.AnimationIntensity ?? 0.5f, 0f, 1f),
                    IsActive = l.IsActive,
                });
            }
        }

        private async Task AddPortalsAsync(List<ExportPortal> portalsRaw, Dictionary<Guid, Guid> stageRemap, List<string> warnings)
        {
            // Create portals (first pass — ReturnPortalId resolved after)
            var portalRemap = new Dictionary<Guid, Guid>();
            foreach (var p in portalsRaw)
            {
                if (!stageRemap.TryGetValue(p.SourceStageId, out var newSrcId)) continue;
                if (!stageRemap.TryGetValue(p.TargetStageId, out var newTgtId))
                {
                    warnings.Add($"Portail '{p.Label ?? p.Id.ToString()}' : stage cible absent de l'export (portail cross-map ignoré).");
                    continue;
                }
                var newPortalId = Guid.NewGuid();
                portalRemap[p.Id] = newPortalId;
                _context.StagePortals.Add(new StagePortal
                {
                    Id = newPortalId,
                    SourceStageId = newSrcId,
                    TargetStageId = newTgtId,
                    PosX = p.PosX, PosY = p.PosY,
                    TargetX = p.TargetX, TargetY = p.TargetY,
                    ReturnPortalId = null,
                    Label = p.Label,
                    Icon = p.Icon,
                });
            }
            await _context.SaveChangesAsync();

            // Second pass — wire ReturnPortalId
            foreach (var p in portalsRaw)
            {
                if (p.ReturnPortalId == null) continue;
                if (!portalRemap.TryGetValue(p.Id, out var newPortalId)) continue;
                if (!portalRemap.TryGetValue(p.ReturnPortalId.Value, out var newReturnId)) continue;
                var portal = await _context.StagePortals.FindAsync(newPortalId);
                if (portal != null) portal.ReturnPortalId = newReturnId;
            }
            await _context.SaveChangesAsync();
        }
    }
}
