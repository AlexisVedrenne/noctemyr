using Noctaris.Mappers;
using Noctaris.DTOs.Map;
using Noctaris.Exceptions;
using Noctaris.Repositories.MapRepo;
using Noctaris.Entities;
using Noctaris.Repositories.CampaignRepo;
using System.Collections.ObjectModel;
using Noctaris.Services.MediaService;
using Noctaris.Services.Realtime;

namespace Noctaris.Services.MapService
{
    public class MapService :IMapService
    {
        private readonly IMapRepository _mapRepository;
        private readonly ICampaignRepository _campaignRepository;
        private readonly IMediaService _mediaService;
        private readonly IRealtimeNotifier _realtime;

        public MapService(IMapRepository repository, ICampaignRepository campaignRepository, IMediaService mediaService, IRealtimeNotifier realtime)
        {
            _mapRepository = repository;
            _campaignRepository = campaignRepository;
            _mediaService = mediaService;
            _realtime = realtime;
        }

        // Limits shared by creation and configuration.
        private const int MaxNameLength = 100;
        private const int MinGridSize = 10;
        private const int MaxGridSize = 500;
        private const int MaxStageSide = 20000;
        // A level without an image gets 30 x 20 cells: the grid shows and tokens can be placed.
        private const int DefaultCellsWide = 30;
        private const int DefaultCellsHigh = 20;

        private static string ValidName(string? name, string emptyMessage)
        {
            var trimmed = (name ?? string.Empty).Trim();
            if (trimmed.Length == 0) throw new AppException(emptyMessage, 400);
            if (trimmed.Length > MaxNameLength) throw new AppException("Le nom ne doit pas dépasser 100 caractères.", 400);
            return trimmed;
        }

        private static void ValidateGridSize(int gridSize)
        {
            if (gridSize < MinGridSize || gridSize > MaxGridSize)
                throw new AppException("La taille de grille doit être comprise entre 10 et 500 px.", 400);
        }

        private static void ValidateStageSize(int width, int height)
        {
            if (width < 1 || height < 1 || width > MaxStageSide || height > MaxStageSide)
                throw new AppException("Les dimensions d'un niveau doivent être comprises entre 1 et 20 000 px.", 400);
        }

        // Levels are picked by number: two levels with the same number would hide one of them.
        private static void EnsureLevelFree(Map map, int level, Guid? exceptStageId)
        {
            var taken = map.Stages.FirstOrDefault(s => s.Level == level && s.Id != exceptStageId);
            if (taken != null)
                throw new AppException($"Le niveau {level} existe déjà sur cette carte ({taken.Name}).", 409);
        }

        /// <summary>
        /// The players' stage was just deleted: show them another one (same map first, then the
        /// oldest map), so nobody is left on a stage that no longer exists.
        /// </summary>
        private async Task ReassignActiveStageAsync(Guid campaignId, ICollection<Guid> deletedStageIds, Guid? sameMapId, string originClientId)
        {
            var campaign = await _campaignRepository.FetchCampaignByIdAsync(campaignId);
            if (campaign?.ActiveStageId is not Guid active || !deletedStageIds.Contains(active)) return;
            var maps = await _mapRepository.FetchAllMapFromCampaignAsync(campaignId);
            var next = maps
                .OrderBy(m => m.Id == sameMapId ? 0 : 1).ThenBy(m => m.CreatedAt)
                .SelectMany(m => m.Stages.OrderBy(s => s.Level))
                .FirstOrDefault(s => !deletedStageIds.Contains(s.Id));
            await _campaignRepository.SetActiveStageAsync(campaignId, next?.Id);
            if (next == null) return;
            var dto = next.ToMapStageDto();
            dto.IsActive = true;
            await _realtime.BroadcastStageActivated(campaignId.ToString(), dto, originClientId);
        }

        public async Task<ICollection<MapDto>> FetchAllMapFromCampaign(Guid idCampaign)
        {
            var maps = await _mapRepository.FetchAllMapFromCampaignAsync(idCampaign);
            var dtos = maps.ToMapDtos();
            var campaign = await _campaignRepository.FetchCampaignByIdAsync(idCampaign);
            if (campaign?.ActiveStageId.HasValue == true)
            {
                foreach (var mapDto in dtos)
                    foreach (var stageDto in mapDto.Stages ?? [])
                        if (stageDto.Id == campaign.ActiveStageId.Value)
                            stageDto.IsActive = true;
            }
            return dtos;
        }
        /// <summary>
        /// One level as it is now (portals included): a page reads it again when its view arrives on
        /// it, since the changes made while it looked elsewhere (sync of a map's levels, settings)
        /// were only announced to the level's group.
        /// </summary>
        public async Task<MapStageDto> FetchStage(Guid stageId)
        {
            var stage = await _mapRepository.FetchMapStageAsync(stageId)
                ?? throw new AppException("Niveau introuvable.", 404);
            var dto = stage.ToMapStageDto();
            dto.IsActive = stage.Map.Campaign?.ActiveStageId == stageId;
            return dto;
        }

        public async Task<Guid> CreateMapAsync(MapDto mapDto, string originClientId)
        {
             if (mapDto.Campaign == null || mapDto.Campaign.Id == Guid.Empty)
                 throw new AppException("L'id de la campagne doit être fourni.");

             var name = ValidName(mapDto.Name, "Le nom de la carte est obligatoire.");
             ValidateGridSize(mapDto.GridSize);

             var campaign = await _campaignRepository.FetchCampaignByIdAsync(mapDto.Campaign.Id);
             if (campaign == null)
                 throw new AppException("La campagne n'existe pas.", 404);

             // Level 0 has no image yet: default size, so the map is not an invisible 0 x 0 area.
             var mapStage = new MapStage
             {
                 Level = 0,
                 Name = name,
                 Width = mapDto.GridSize * DefaultCellsWide,
                 Height = mapDto.GridSize * DefaultCellsHigh,
             };

             var map = new Map
             {
                 Name = name,
                 Description = mapDto.Description,
                 GridSize = mapDto.GridSize,
                 ShowGrid = mapDto.ShowGrid,
                 Campaign = campaign,
                 Stages = new List<MapStage> { mapStage }
             };

            var createdMap = await _mapRepository.CreateMapAsync(map);
             if(originClientId != null)
             {
                 var dto = createdMap.ToMapDto();
                 await _realtime.BroadcastMapCreated(createdMap.Campaign.Id.ToString(), dto, originClientId);
             }
             return createdMap.Id;
        }

        public async Task DeleteMap(Guid id,string originClientId)
        {
            var map = await _mapRepository.FetchMapByIdAsync(id);
            if(map == null)
            {
                throw new AppException("La map n'existe pas.", 404);
            }
            var campaignId = map.Campaign.Id;
            var stageIds = map.Stages.Select(s => s.Id).ToList();
            var folders = await _mediaService.FetchAllFolderByEntity(map.Id, "Map");
            foreach (var folder in folders)
            {
                await _mediaService.DeleteFolderRecursiveUncheckedAsync(folder.Id);

            }

            await _mapRepository.DeleteMapAsync(map);
            if (originClientId != null)
            {
                await _realtime.BroadcastMapDeleted(map.Campaign.Id.ToString(), id.ToString(),originClientId);
            }
            await ReassignActiveStageAsync(campaignId, stageIds, null, originClientId);
        }
        public async Task CreateMapStage(MapStageDto stageDto,Guid idMap,string originClientId)
        {
            var map = await _mapRepository.FetchMapByIdAsync(idMap);
            if(map == null)
            {
                throw new AppException("La map n'existe pas", 404);
            }
            var name = ValidName(stageDto.Name, "Le nom du niveau est obligatoire.");
            EnsureLevelFree(map, stageDto.Level, null);
            var width = stageDto.Width;
            var height = stageDto.Height;
            if (width == 0 && height == 0 && stageDto.MediaFileId == null)
            {
                width = map.GridSize * DefaultCellsWide;
                height = map.GridSize * DefaultCellsHigh;
            }
            ValidateStageSize(width, height);
            MapStage stage = new MapStage
            {
                Name = name,
                Width = width,
                Height = height,
                Level = stageDto.Level,
                Map = map,
                MediaFileId = stageDto.MediaFileId
            };
            var stageCreated = await _mapRepository.CreateMapStageAsync(stage);
            if(originClientId != null)
            {
                var dto = stageCreated.ToMapStageDto();
                await _realtime.BroadcastStageCreated(stageCreated.Map.Campaign.Id.ToString(),stageCreated.Map.Id.ToString(), dto, originClientId);
            }
        }
        async public Task DeleteMapStage(Guid idMapStage,string originClientId)
        {
            var stage = await _mapRepository.FetchMapStageAsync(idMapStage);
            if (stage ==null)
            {
                throw new AppException("Carte introuvable",404);
            }
            var campaignId = stage.Map.Campaign.Id;
            var mapId = stage.Map.Id;
            await _mapRepository.DeleteMapStageAsync(stage);
            if (originClientId != null)
            {
                await _realtime.BroadcastStageDeleted(campaignId.ToString(), mapId.ToString(), idMapStage.ToString(), originClientId);
            }
            await ReassignActiveStageAsync(campaignId, [idMapStage], mapId, originClientId);
        }
        public async Task SaveMapConfig(MapDto mapDto,string originClientId)
        {
            if (mapDto.Id == null)
                throw new AppException("L'id n'est pas fourni.");

            var map = await _mapRepository.FetchMapByIdAsync(mapDto.Id);
            if (map == null)
                throw new AppException("La carte n'existe pas.", 404);

            var name = ValidName(mapDto.Name, "Le nom de la carte est obligatoire.");
            ValidateGridSize(mapDto.GridSize);

            // Levels are edited through their own configuration (SaveMapStageConfig), not here.
            map.Name = name;
            map.Description = mapDto.Description;
            map.GridSize = mapDto.GridSize;
            map.ShowGrid = mapDto.ShowGrid;
            // Turning a sync on lines every level up on the reference one.
            var weatherTurnedOn = mapDto.SyncWeather == true && !map.SyncWeather;
            var dayNightTurnedOn = mapDto.SyncDayNight == true && !map.SyncDayNight;
            if (mapDto.SyncWeather is bool syncWeather) map.SyncWeather = syncWeather;
            if (mapDto.SyncDayNight is bool syncDayNight) map.SyncDayNight = syncDayNight;
            map.UpdatedAt = DateTime.UtcNow;
            await _mapRepository.UpdateMapAsync(map);
            if (originClientId != null)
            {
                var updatedMap = map.ToMapDto();
                await _realtime.BroadcastMapUpdated(map.Campaign.Id.ToString(), updatedMap, originClientId);
            }

            if (weatherTurnedOn || dayNightTurnedOn)
            {
                // The level the GM is looking at when it is on this map, else the lowest level.
                var source = map.Stages.FirstOrDefault(s => s.Id == mapDto.SyncFromStageId)
                    ?? map.Stages.OrderBy(s => s.Level).FirstOrDefault();
                if (source != null)
                    await SyncLevelsAsync(map, source, weatherTurnedOn, dayNightTurnedOn, originClientId);
            }
        }

        private static bool CopyWeather(MapStage from, MapStage to)
        {
            var changed = to.WeatherType != from.WeatherType || to.WeatherIntensity != from.WeatherIntensity
                || to.WeatherWindAngle != from.WeatherWindAngle || to.WeatherSoundEnabled != from.WeatherSoundEnabled
                || to.WeatherSoundVolume != from.WeatherSoundVolume
                || to.CloudDensity != from.CloudDensity || to.CloudSpeed != from.CloudSpeed;
            to.WeatherType = from.WeatherType;
            to.WeatherIntensity = from.WeatherIntensity;
            to.WeatherWindAngle = from.WeatherWindAngle;
            to.WeatherSoundEnabled = from.WeatherSoundEnabled;
            to.WeatherSoundVolume = from.WeatherSoundVolume;
            to.CloudDensity = from.CloudDensity;
            to.CloudSpeed = from.CloudSpeed;
            return changed;
        }

        private static bool CopyDayNight(MapStage from, MapStage to)
        {
            var changed = to.DayNightEnabled != from.DayNightEnabled || to.TimeOfDay != from.TimeOfDay
                || to.DayNightSpeed != from.DayNightSpeed || to.DayNightAffectsVision != from.DayNightAffectsVision
                || to.NightVisionMultiplier != from.NightVisionMultiplier;
            to.DayNightEnabled = from.DayNightEnabled;
            to.TimeOfDay = from.TimeOfDay;
            to.DayNightSpeed = from.DayNightSpeed;
            to.DayNightAffectsVision = from.DayNightAffectsVision;
            to.NightVisionMultiplier = from.NightVisionMultiplier;
            return changed;
        }

        /// <summary>
        /// Gives the other levels of the map the source level's weather and / or day-night; saves and
        /// broadcasts only the levels that changed.
        /// </summary>
        private async Task SyncLevelsAsync(Map map, MapStage source, bool weather, bool dayNight, string? originClientId)
        {
            if (!weather && !dayNight) return;
            foreach (var level in map.Stages.Where(s => s.Id != source.Id))
            {
                // Non-short-circuit "|": both parts are copied.
                var changed = (weather && CopyWeather(source, level)) | (dayNight && CopyDayNight(source, level));
                if (!changed) continue;
                level.UpdatedAt = DateTime.UtcNow;
                await _mapRepository.UpdateMapStageAsync(level);
                await _realtime.BroadcastLevelSynced(map.Campaign.Id.ToString(), level.Id.ToString(),
                    level.ToMapStageDto(), originClientId ?? string.Empty);
            }
        }

        /// <summary>Applies the map's syncs from this level (after it was changed).</summary>
        private async Task SyncFromLevelAsync(Guid mapId, MapStage source, string? originClientId)
        {
            var map = await _mapRepository.FetchMapByIdAsync(mapId);
            if (map is null || (!map.SyncWeather && !map.SyncDayNight)) return;
            await SyncLevelsAsync(map, source, map.SyncWeather, map.SyncDayNight, originClientId);
        }

        public async Task SaveMapStageConfig(MapStageDto mapStageDto, string originClientId)
        {
            if (mapStageDto.Id == Guid.Empty)
                throw new AppException("L'identifiant de la carte n'est pas fourni.");

            var mapStage = await _mapRepository.FetchMapStageAsync(mapStageDto.Id);
            if (mapStage == null)
                throw new AppException("Carte introuvable.", 404);

            // --- Données principales ---
            var stageMap = await _mapRepository.FetchMapByIdAsync(mapStage.Map.Id);
            mapStage.Name = ValidName(mapStageDto.Name, "Le nom du niveau est obligatoire.");
            ValidateStageSize(mapStageDto.Width, mapStageDto.Height);
            EnsureLevelFree(stageMap, mapStageDto.Level, mapStage.Id);
            mapStage.Width = mapStageDto.Width;
            mapStage.Height = mapStageDto.Height;
            mapStage.Level = mapStageDto.Level;
            mapStage.MediaFileId = mapStageDto.MediaFileId;

            // --- Lumière globale ---
            mapStage.GlobalLightEnabled = mapStageDto.GlobalLightEnabled;
            mapStage.GlobalLightIntensity = mapStageDto.GlobalLightIntensity;
            mapStage.GlobalLightColor = mapStageDto.GlobalLightColor ?? "#ffffff";
            mapStage.GlobalLightAngle = mapStageDto.GlobalLightAngle;

            // --- Ambiance visuelle et sonore ---
            mapStage.AmbientColor = mapStageDto.AmbientColor ?? "#ffffff";
            mapStage.AmbientBrightness = mapStageDto.AmbientBrightness;
            mapStage.AmbientSaturation = mapStageDto.AmbientSaturation;
            mapStage.AmbientVolume = mapStageDto.AmbientVolume;
            mapStage.AmbientAudioFileId = mapStageDto.AmbientAudioFileId;
            mapStage.AmbientAudioYoutubeUrl = mapStageDto.AmbientAudioYoutubeUrl;
            mapStage.AmbientAudioLoop = mapStageDto.AmbientAudioLoop;

            // --- Brouillard de guerre ---
            mapStage.FogEnabled = mapStageDto.FogEnabled;
            mapStage.FogExplorationEnabled = mapStageDto.FogExplorationEnabled;
            mapStage.FogUnexploredOpacity = Math.Clamp(mapStageDto.FogUnexploredOpacity, 0.0, 1.0);
            mapStage.FogExploredOpacity = Math.Clamp(mapStageDto.FogExploredOpacity, 0.0, 1.0);
            mapStage.FogColorHex = string.IsNullOrWhiteSpace(mapStageDto.FogColorHex)
                ? "#000000"
                : mapStageDto.FogColorHex;
            mapStage.FogResolution = mapStageDto.FogResolution > 0 ? mapStageDto.FogResolution : 512;

            // --- Cycle jour/nuit ---
            mapStage.DayNightEnabled = mapStageDto.DayNightEnabled;
            mapStage.TimeOfDay = Math.Clamp(mapStageDto.TimeOfDay, 0f, 24f);
            mapStage.DayNightSpeed = mapStageDto.DayNightSpeed;
            mapStage.DayNightAffectsVision = mapStageDto.DayNightAffectsVision;
            mapStage.NightVisionMultiplier = Math.Clamp(mapStageDto.NightVisionMultiplier, 0f, 1f);

            // --- Météo ---
            mapStage.WeatherType = string.IsNullOrWhiteSpace(mapStageDto.WeatherType) ? "none" : mapStageDto.WeatherType;
            mapStage.WeatherIntensity = Math.Clamp(mapStageDto.WeatherIntensity, 0f, 1f);
            mapStage.WeatherSoundEnabled = mapStageDto.WeatherSoundEnabled;
            mapStage.WeatherSoundVolume = Math.Clamp(mapStageDto.WeatherSoundVolume, 0f, 1f);
            mapStage.WeatherWindAngle = mapStageDto.WeatherWindAngle;
            mapStage.CloudDensity = Math.Clamp(mapStageDto.CloudDensity, 0f, 1f);
            mapStage.CloudSpeed = Math.Clamp(mapStageDto.CloudSpeed, 0f, 1f);

            // --- Point d'apparition ---
            mapStage.SpawnPointX = mapStageDto.SpawnPointX;
            mapStage.SpawnPointY = mapStageDto.SpawnPointY;

            // --- Métadonnées ---
            mapStage.UpdatedAt = DateTime.UtcNow;

            await _mapRepository.UpdateMapStageAsync(mapStage);

            if (originClientId != null)
            {
                var updatedStage = mapStage.ToMapStageDto();
                await _realtime.BroadcastStageUpdated(mapStage.Id.ToString(), updatedStage, originClientId);
            }

            // Weather / day-night shared by the map's levels: the others follow.
            if (stageMap.SyncWeather || stageMap.SyncDayNight)
                await SyncLevelsAsync(stageMap, mapStage, stageMap.SyncWeather, stageMap.SyncDayNight, originClientId);
        }

        public async Task<MapStageDto> ActivateStage(Guid stageId, string? originClientId)
        {
            var stage = await _mapRepository.FetchMapStageAsync(stageId);
            if (stage == null)
                throw new AppException("Carte introuvable.", 404);

            var campaignId = stage.Map.Campaign.Id;
            await _campaignRepository.SetActiveStageAsync(campaignId, stageId);

            var dto = stage.ToMapStageDto();
            dto.IsActive = true;
            await _realtime.BroadcastStageActivated(campaignId.ToString(), dto, originClientId);
            return dto;
        }

        public async Task UpdateTimeOfDay(Guid stageId, float timeOfDay, string? originClientId)
        {
            var stage = await _mapRepository.FetchMapStageAsync(stageId)
                ?? throw new AppException("Stage introuvable.", 404);

            stage.TimeOfDay = Math.Clamp(timeOfDay, 0f, 24f);
            stage.UpdatedAt = DateTime.UtcNow;
            await _mapRepository.UpdateMapStageAsync(stage);

            if (originClientId != null)
                await _realtime.BroadcastTimeOfDayChanged(stageId.ToString(), stage.TimeOfDay, originClientId);
            if (stage.Map.SyncDayNight)
                await SyncFromLevelAsync(stage.Map.Id, stage, originClientId);
        }

        public async Task UpdateWeather(Guid stageId, string weatherType, float intensity, float? windAngle, string? originClientId,
            float? cloudDensity = null, float? cloudSpeed = null)
        {
            var stage = await _mapRepository.FetchMapStageAsync(stageId)
                ?? throw new AppException("Stage introuvable.", 404);

            stage.WeatherType = string.IsNullOrWhiteSpace(weatherType) ? "none" : weatherType;
            stage.WeatherIntensity = Math.Clamp(intensity, 0f, 1f);
            stage.WeatherWindAngle = windAngle;
            // Clouds: absent = kept.
            if (cloudDensity.HasValue) stage.CloudDensity = Math.Clamp(cloudDensity.Value, 0f, 1f);
            if (cloudSpeed.HasValue) stage.CloudSpeed = Math.Clamp(cloudSpeed.Value, 0f, 1f);
            stage.UpdatedAt = DateTime.UtcNow;
            await _mapRepository.UpdateMapStageAsync(stage);

            if (originClientId != null)
                await _realtime.BroadcastWeatherChanged(stageId.ToString(), stage.WeatherType, stage.WeatherIntensity, stage.WeatherSoundEnabled, stage.WeatherSoundVolume, originClientId);
            if (stage.Map.SyncWeather)
                await SyncFromLevelAsync(stage.Map.Id, stage, originClientId);
        }
    }
}
