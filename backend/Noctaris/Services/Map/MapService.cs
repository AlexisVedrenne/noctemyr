using AutoMapper;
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
        private readonly IMapper _mapper;
        private readonly IMapRepository _mapRepository;
        private readonly ICampaignRepository _campaignRepository;
        private readonly IMediaService _mediaService;
        private readonly IRealtimeNotifier _realtime;

        public MapService(IMapper mapper, IMapRepository repository, ICampaignRepository campaignRepository, IMediaService mediaService, IRealtimeNotifier realtime)
        {
            _mapper = mapper;
            _mapRepository = repository;
            _campaignRepository = campaignRepository;
            _mediaService = mediaService;
            _realtime = realtime;
        }

        public async Task<ICollection<MapDto>> FetchAllMapFromCampaign(Guid idCampaign)
        {
            var maps = await _mapRepository.FetchAllMapFromCampaignAsync(idCampaign);
            var dtos = _mapper.Map<ICollection<MapDto>>(maps);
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
        public async Task CreateMapAsync(MapDto mapDto, string originClientId)
        {
             if (mapDto.Campaign == null || mapDto.Campaign.Id == Guid.Empty)
                 throw new AppException("L'id de la campagne doit être fourni.");

             var campaign = await _campaignRepository.FetchCampaignByIdAsync(mapDto.Campaign.Id);
             if (campaign == null)
                 throw new AppException("La campagne n'existe pas.", 404);

             var mapStage = new MapStage
             {
                 Level = 0,
                 Name = mapDto.Name,
             };

             var map = new Map
             {
                 Name = mapDto.Name,
                 Description = mapDto.Description,
                 GridSize = mapDto.GridSize,
                 ShowGrid = mapDto.ShowGrid,
                 Campaign = campaign,
                 Stages = new List<MapStage> { mapStage }
             };

            var createdMap = await _mapRepository.CreateMapAsync(map);
             if(originClientId != null)
             {
                 var dto = _mapper.Map<MapDto>(createdMap);
                 await _realtime.BroadcastMapCreated(createdMap.Campaign.Id.ToString(), dto, originClientId);
             }
        }

        public async Task DeleteMap(Guid id,string originClientId)
        {
            var map = await _mapRepository.FetchMapByIdAsync(id);
            if(map == null)
            {
                throw new AppException("La map n'existe pas.", 404);
            }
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
        }
        public async Task CreateMapStage(MapStageDto stageDto,Guid idMap,string originClientId)
        {
            var map = await _mapRepository.FetchMapByIdAsync(idMap);
            if(map == null)
            {
                throw new AppException("La map n'existe pas", 404);
            }
            foreach(MapStage mapStage in map.Stages)
            {
                if(mapStage.Level == stageDto.Level)
                {
                    throw new AppException($"Une carte avec le level {stageDto.Level} existe déjà. ({mapStage.Name})");
                }
            }
            MapStage stage = new MapStage
            {
                Name = stageDto.Name,
                Width = stageDto.Width,
                Height = stageDto.Height,
                Level = stageDto.Level,
                Map = map,
                MediaFileId = stageDto.MediaFileId
            };
            var stageCreated = await _mapRepository.CreateMapStageAsync(stage);
            if(originClientId != null)
            {
                var dto = _mapper.Map<MapStageDto>(stageCreated);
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
            await _mapRepository.DeleteMapStageAsync(stage);
            if (originClientId != null)
            {
                await _realtime.BroadcastStageDeleted(stage.Map.Campaign.Id.ToString(), stage.Map.Id.ToString(),stage.Id.ToString(), originClientId);
            }
        }
        public async Task SaveMapConfig(MapDto mapDto,string originClientId)
        {
            if (mapDto.Id == null)
                throw new AppException("L'id n'est pas fourni.");

            var map = await _mapRepository.FetchMapByIdAsync(mapDto.Id);
            if (map == null)
                throw new AppException("La scène n'existe pas.", 404);

            if (mapDto.Stages != null)
            {
                foreach (var stageDto in mapDto.Stages)
                {
                    var stage = await _mapRepository.FetchMapStageAsync(stageDto.Id);
                    if (stage == null) continue;
                    stage.Name = stageDto.Name;
                    stage.Width = stageDto.Width;
                    stage.Height = stageDto.Height;
                    stage.Level = stageDto.Level;
                    stage.MediaFileId = stageDto.MediaFileId;
                    stage.UpdatedAt = DateTime.UtcNow;

                    await _mapRepository.UpdateMapStageAsync(stage);
                }
            }

            map.Name = mapDto.Name;
            map.Description = mapDto.Description;
            map.GridSize = mapDto.GridSize;
            map.ShowGrid = mapDto.ShowGrid;
            map.UpdatedAt = DateTime.UtcNow;
            await _mapRepository.UpdateMapAsync(map);
            if (originClientId != null)
            {
                var updatedMap = _mapper.Map<MapDto>(map);
                await _realtime.BroadcastMapUpdated(map.Campaign.Id.ToString(), updatedMap, originClientId);
            }
        }

        public async Task SaveMapStageConfig(MapStageDto mapStageDto, string originClientId)
        {
            if (mapStageDto.Id == Guid.Empty)
                throw new AppException("L'identifiant de la carte n'est pas fourni.");

            var mapStage = await _mapRepository.FetchMapStageAsync(mapStageDto.Id);
            if (mapStage == null)
                throw new AppException("Carte introuvable.", 404);

            // --- Données principales ---
            mapStage.Name = mapStageDto.Name ?? string.Empty;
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

            // --- Point d'apparition ---
            mapStage.SpawnPointX = mapStageDto.SpawnPointX;
            mapStage.SpawnPointY = mapStageDto.SpawnPointY;

            // --- Métadonnées ---
            mapStage.UpdatedAt = DateTime.UtcNow;

            await _mapRepository.UpdateMapStageAsync(mapStage);

            if (originClientId != null)
            {
                var updatedStage = _mapper.Map<MapStageDto>(mapStage);
                await _realtime.BroadcastStageUpdated(mapStage.Id.ToString(), updatedStage, originClientId);
            }
        }

        public async Task<MapStageDto> ActivateStage(Guid stageId, string? originClientId)
        {
            var stage = await _mapRepository.FetchMapStageAsync(stageId);
            if (stage == null)
                throw new AppException("Carte introuvable.", 404);

            var campaignId = stage.Map.Campaign.Id;
            await _campaignRepository.SetActiveStageAsync(campaignId, stageId);

            var dto = _mapper.Map<MapStageDto>(stage);
            dto.IsActive = true;
            await _realtime.BroadcastStageActivated(campaignId.ToString(), dto, originClientId);
            return dto;
        }

        public async Task UpdateTimeOfDay(Guid stageId, float timeOfDay, string? originClientId)
        {
            var stage = await _mapRepository.FetchMapStageByIdAsync(stageId)
                ?? throw new AppException("Stage introuvable.", 404);

            stage.TimeOfDay = Math.Clamp(timeOfDay, 0f, 24f);
            stage.UpdatedAt = DateTime.UtcNow;
            await _mapRepository.UpdateMapStageAsync(stage);

            if (originClientId != null)
                await _realtime.BroadcastTimeOfDayChanged(stageId.ToString(), stage.TimeOfDay, originClientId);
        }

        public async Task UpdateWeather(Guid stageId, string weatherType, float intensity, float? windAngle, string? originClientId)
        {
            var stage = await _mapRepository.FetchMapStageByIdAsync(stageId)
                ?? throw new AppException("Stage introuvable.", 404);

            stage.WeatherType = string.IsNullOrWhiteSpace(weatherType) ? "none" : weatherType;
            stage.WeatherIntensity = Math.Clamp(intensity, 0f, 1f);
            stage.WeatherWindAngle = windAngle;
            stage.UpdatedAt = DateTime.UtcNow;
            await _mapRepository.UpdateMapStageAsync(stage);

            if (originClientId != null)
                await _realtime.BroadcastWeatherChanged(stageId.ToString(), stage.WeatherType, stage.WeatherIntensity, stage.WeatherSoundEnabled, stage.WeatherSoundVolume, originClientId);
        }
    }
}
