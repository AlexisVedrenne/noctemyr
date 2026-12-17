using System.IO.Compression;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.DTOs.Map;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Helpers;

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
        private readonly NoctarisContext _context;
        private readonly IWebHostEnvironment _env;

        private static readonly JsonSerializerOptions _json = new()
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            WriteIndented = false,
            DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
        };

        public MapExportService(NoctarisContext context, IWebHostEnvironment env)
        {
            _context = context;
            _env = env;
        }

        // ─── Export ──────────────────────────────────────────────────────────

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
                    .SelectMany(m => m.Stages.Select(s => new ExportStage(
                        Id: s.Id, MapId: m.Id, Name: s.Name,
                        Width: s.Width, Height: s.Height, Level: s.Level,
                        MediaFileId: s.MediaFileId, AmbientAudioFileId: s.AmbientAudioFileId,
                        AmbientAudioYoutubeUrl: s.AmbientAudioYoutubeUrl, AmbientAudioLoop: s.AmbientAudioLoop,
                        GlobalLightEnabled: s.GlobalLightEnabled, GlobalLightIntensity: s.GlobalLightIntensity,
                        GlobalLightColor: s.GlobalLightColor, GlobalLightAngle: s.GlobalLightAngle,
                        AmbientColor: s.AmbientColor, AmbientBrightness: s.AmbientBrightness,
                        AmbientSaturation: s.AmbientSaturation, AmbientVolume: s.AmbientVolume,
                        FogEnabled: s.FogEnabled, FogExplorationEnabled: s.FogExplorationEnabled,
                        FogUnexploredOpacity: s.FogUnexploredOpacity, FogExploredOpacity: s.FogExploredOpacity,
                        FogColorHex: s.FogColorHex, FogResolution: s.FogResolution,
                        DayNightEnabled: s.DayNightEnabled, TimeOfDay: s.TimeOfDay,
                        DayNightSpeed: s.DayNightSpeed, DayNightAffectsVision: s.DayNightAffectsVision,
                        NightVisionMultiplier: s.NightVisionMultiplier,
                        WeatherType: s.WeatherType, WeatherIntensity: s.WeatherIntensity,
                        WeatherSoundEnabled: s.WeatherSoundEnabled, WeatherSoundVolume: s.WeatherSoundVolume,
                        WeatherWindAngle: s.WeatherWindAngle,
                        CloudDensity: s.CloudDensity, CloudSpeed: s.CloudSpeed,
                        SpawnPointX: s.SpawnPointX, SpawnPointY: s.SpawnPointY
                    )))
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

        // ─── Import ──────────────────────────────────────────────────────────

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
                        mediaCount++;
                    }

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

                        _context.MapStages.Add(new MapStage
                        {
                            Id = newStageId,
                            Name = rawStage.Name,
                            Width = rawStage.Width,
                            Height = rawStage.Height,
                            Level = rawStage.Level,
                            Map = newMap,
                            MediaFileId = rawStage.MediaFileId.HasValue && mediaRemap.TryGetValue(rawStage.MediaFileId.Value, out var mfId) ? mfId : null,
                            AmbientAudioFileId = rawStage.AmbientAudioFileId.HasValue && mediaRemap.TryGetValue(rawStage.AmbientAudioFileId.Value, out var afId) ? afId : null,
                            AmbientAudioYoutubeUrl = rawStage.AmbientAudioYoutubeUrl,
                            AmbientAudioLoop = rawStage.AmbientAudioLoop,
                            GlobalLightEnabled = rawStage.GlobalLightEnabled,
                            GlobalLightIntensity = rawStage.GlobalLightIntensity,
                            GlobalLightColor = rawStage.GlobalLightColor,
                            GlobalLightAngle = rawStage.GlobalLightAngle,
                            AmbientColor = rawStage.AmbientColor,
                            AmbientBrightness = rawStage.AmbientBrightness,
                            AmbientSaturation = rawStage.AmbientSaturation,
                            AmbientVolume = rawStage.AmbientVolume,
                            FogEnabled = rawStage.FogEnabled,
                            FogExplorationEnabled = rawStage.FogExplorationEnabled,
                            FogUnexploredOpacity = rawStage.FogUnexploredOpacity,
                            FogExploredOpacity = rawStage.FogExploredOpacity,
                            FogColorHex = rawStage.FogColorHex,
                            FogResolution = rawStage.FogResolution,
                            DayNightEnabled = rawStage.DayNightEnabled,
                            TimeOfDay = rawStage.TimeOfDay,
                            DayNightSpeed = rawStage.DayNightSpeed,
                            DayNightAffectsVision = rawStage.DayNightAffectsVision,
                            NightVisionMultiplier = rawStage.NightVisionMultiplier,
                            WeatherType = rawStage.WeatherType,
                            WeatherIntensity = rawStage.WeatherIntensity,
                            WeatherSoundEnabled = rawStage.WeatherSoundEnabled,
                            WeatherSoundVolume = rawStage.WeatherSoundVolume,
                            WeatherWindAngle = rawStage.WeatherWindAngle,
                            // Older archives have no clouds.
                            CloudDensity = Math.Clamp(rawStage.CloudDensity ?? 0f, 0f, 1f),
                            CloudSpeed = Math.Clamp(rawStage.CloudSpeed ?? 0.5f, 0f, 1f),
                            SpawnPointX = rawStage.SpawnPointX,
                            SpawnPointY = rawStage.SpawnPointY,
                        });
                    }
                }
                await _context.SaveChangesAsync();

                // Create walls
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

                // Create roofs (same limits as the API)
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

                // Create light sources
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
                await _context.SaveChangesAsync();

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

        // ─── Helpers ─────────────────────────────────────────────────────────

        private static async Task WriteJson<T>(ZipArchive zip, string name, T data)
        {
            var entry = zip.CreateEntry(name, CompressionLevel.Optimal);
            await using var stream = entry.Open();
            await JsonSerializer.SerializeAsync(stream, data, _json);
        }

        private static async Task<T?> ReadJson<T>(ZipArchive zip, string name)
        {
            var entry = zip.GetEntry(name);
            if (entry == null) return default;
            using var stream = entry.Open();
            return await JsonSerializer.DeserializeAsync<T>(stream, _json);
        }

        // ─── Export record types ─────────────────────────────────────────────

        private sealed record ExportManifest(string Version, DateTime ExportedAt, List<Guid> Maps);

        // Sync flags default to false for archives exported before they existed.
        private sealed record ExportMap(
            Guid Id, string Name, string Description, int GridSize, bool ShowGrid,
            bool SyncWeather = false, bool SyncDayNight = false);

        private sealed record ExportStage(
            Guid Id, Guid MapId, string Name, int Width, int Height, int Level,
            Guid? MediaFileId, Guid? AmbientAudioFileId, string? AmbientAudioYoutubeUrl, bool AmbientAudioLoop,
            bool GlobalLightEnabled, double GlobalLightIntensity, string GlobalLightColor, double GlobalLightAngle,
            string AmbientColor, double AmbientBrightness, double AmbientSaturation, double AmbientVolume,
            bool FogEnabled, bool FogExplorationEnabled, double FogUnexploredOpacity, double FogExploredOpacity,
            string FogColorHex, int FogResolution,
            bool DayNightEnabled, float TimeOfDay, float DayNightSpeed, bool DayNightAffectsVision, float NightVisionMultiplier,
            string WeatherType, float WeatherIntensity, bool WeatherSoundEnabled, float WeatherSoundVolume, float? WeatherWindAngle,
            float? CloudDensity, float? CloudSpeed,
            float SpawnPointX, float SpawnPointY);

        private sealed record ExportWall(
            Guid Id, Guid MapStageId, float X1, float Y1, float X2, float Y2,
            string Type, bool IsDoorOpen, bool IsDoorLocked, string? SoundPreset);

        private sealed record ExportRoof(Guid MapStageId, List<ExportPoint> Points);

        private sealed record ExportPoint(float X, float Y);

        private sealed record ExportLight(
            Guid Id, Guid MapStageId, float PositionX, float PositionY,
            string? Label, string ColorHex, float RangeMeters, float AttenuationMeters,
            float Intensity, string Animation, bool IsActive,
            float? AnimationSpeed, float? AnimationIntensity);

        private sealed record ExportPortal(
            Guid Id, Guid SourceStageId, Guid TargetStageId,
            float PosX, float PosY, float TargetX, float TargetY,
            Guid? ReturnPortalId, string? Label, string Icon);

        private sealed record ExportMediaRef(string Filename, string MimeType, string Name);
    }
}
