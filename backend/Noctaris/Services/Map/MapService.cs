using AutoMapper;
using Noctaris.DTOs.Map;
using Noctaris.Exceptions;
using Noctaris.Repositories.MapRepo;
using Noctaris.Repositories.TokenRepo;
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
        private readonly ITokenRepository _tokenRepository;

        public MapService(IMapper mapper, IMapRepository repository, ICampaignRepository campaignRepository, IMediaService mediaService, IRealtimeNotifier realtime, ITokenRepository tokenRepository)
        {
            _mapper = mapper;
            _mapRepository = repository;
            _campaignRepository = campaignRepository;
            _mediaService = mediaService;
            _realtime = realtime;
            _tokenRepository = tokenRepository;
        }

        public async Task<ICollection<MapDto>> FetchAllMapFromCampaign(Guid idCampaign)
        {
            try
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
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer la personnage", ex);
            }
        }
        public async Task CreateMapAsync(MapDto mapDto, string originClientId)
        {
            try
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
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de créer la carte.", ex);
            }
        }

        public async Task DeleteMap(Guid id,string originClientId)
        {
            try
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
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de supprimer la carte.", ex);
            }
        }
        public async Task CreateMapStage(MapStageDto stageDto,Guid idMap,string originClientId)
        {
            try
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
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de créer la carte.", ex);
            }
        }
        async public Task DeleteMapStage(Guid idMapStage,string originClientId)
        {
            try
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
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de créer la carte.", ex);
            }
        }
        public async Task SaveMapConfig(MapDto mapDto,string originClientId)
        {
            try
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
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de sauvegarder la carte.", ex);
            }
        }

        public async Task SaveMapStageConfig(MapStageDto mapStageDto, string originClientId)
        {
            try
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
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de sauvegarder la carte.", ex);
            }
        }        public async Task<MapStageDto> ActivateStage(Guid stageId, string? originClientId)
        {
            try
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
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible d'activer la carte.", ex);
            }
        }

        public async Task<StagePortalDto> CreatePortal(Guid stageId, StagePortalDto dto, string? originClientId)
        {
            try
            {
                var stage = await _mapRepository.FetchMapStageAsync(stageId)
                    ?? throw new AppException("Stage introuvable.", 404);

                var portal = new StagePortal
                {
                    SourceStageId = stageId,
                    TargetStageId = dto.TargetStageId,
                    PosX = dto.PosX,
                    PosY = dto.PosY,
                    TargetX = dto.TargetX,
                    TargetY = dto.TargetY,
                    ReturnPortalId = dto.ReturnPortalId,
                    Label = dto.Label,
                    Icon = string.IsNullOrEmpty(dto.Icon) ? "mdi-door" : dto.Icon,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow,
                };

                await _mapRepository.CreatePortalAsync(portal);
                var updatedStage = await _mapRepository.FetchMapStageAsync(stageId);
                var stageDto = _mapper.Map<MapStageDto>(updatedStage);
                await _realtime.BroadcastStageUpdated(stageId.ToString(), stageDto, originClientId ?? string.Empty);
                return _mapper.Map<StagePortalDto>(portal);
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de créer le portail.", ex); }
        }

        public async Task<StagePortalDto> UpdatePortal(Guid portalId, StagePortalDto dto, string? originClientId)
        {
            try
            {
                var portal = await _mapRepository.FetchPortalByIdAsync(portalId)
                    ?? throw new AppException("Portail introuvable.", 404);

                portal.PosX = dto.PosX;
                portal.PosY = dto.PosY;
                portal.TargetX = dto.TargetX;
                portal.TargetY = dto.TargetY;
                portal.TargetStageId = dto.TargetStageId;
                portal.ReturnPortalId = dto.ReturnPortalId;
                portal.Label = dto.Label;
                portal.Icon = string.IsNullOrEmpty(dto.Icon) ? "mdi-door" : dto.Icon;
                portal.UpdatedAt = DateTime.UtcNow;

                await _mapRepository.UpdatePortalAsync(portal);
                var updatedStage = await _mapRepository.FetchMapStageAsync(portal.SourceStageId);
                var stageDto = _mapper.Map<MapStageDto>(updatedStage);
                await _realtime.BroadcastStageUpdated(portal.SourceStageId.ToString(), stageDto, originClientId ?? string.Empty);
                return _mapper.Map<StagePortalDto>(portal);
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de mettre à jour le portail.", ex); }
        }

        public async Task DeletePortal(Guid portalId, string? originClientId)
        {
            try
            {
                var portal = await _mapRepository.FetchPortalByIdAsync(portalId)
                    ?? throw new AppException("Portail introuvable.", 404);

                var sourceStageId = portal.SourceStageId;
                await _mapRepository.DeletePortalAsync(portal);
                var updatedStage = await _mapRepository.FetchMapStageAsync(sourceStageId);
                var stageDto = _mapper.Map<MapStageDto>(updatedStage);
                await _realtime.BroadcastStageUpdated(sourceStageId.ToString(), stageDto, originClientId ?? string.Empty);
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de supprimer le portail.", ex); }
        }

        public async Task<TokenDto> TraversePortal(Guid portalId, Guid tokenId, string? originClientId)
        {
            try
            {
                var portal = await _mapRepository.FetchPortalByIdAsync(portalId)
                    ?? throw new AppException("Portail introuvable.", 404);

                var token = await _tokenRepository.FetchTokenByIdAsync(tokenId)
                    ?? throw new AppException("Token introuvable.", 404);

                if (token.StageId != portal.SourceStageId)
                    throw new AppException("Ce token n'est pas sur la scène source du portail.", 400);

                var sourceStageId = token.StageId.ToString();
                token.StageId = portal.TargetStageId;

                // Destination dynamique : portail retour → sa position ; sinon spawn point du stage cible
                if (portal.ReturnPortal != null)
                {
                    token.PositionX = portal.ReturnPortal.PosX;
                    token.PositionY = portal.ReturnPortal.PosY;
                }
                else if (portal.TargetStage != null && (portal.TargetStage.SpawnPointX != 0 || portal.TargetStage.SpawnPointY != 0))
                {
                    token.PositionX = portal.TargetStage.SpawnPointX;
                    token.PositionY = portal.TargetStage.SpawnPointY;
                }
                else
                {
                    token.PositionX = portal.TargetX;
                    token.PositionY = portal.TargetY;
                }

                token.UpdatedAt = DateTime.UtcNow;

                await _tokenRepository.UpdateTokenAsync(token);
                var updatedToken = await _tokenRepository.FetchTokenByIdAsync(tokenId);
                var tokenDto = _mapper.Map<TokenDto>(updatedToken);

                var campaignId = portal.SourceStage.Map.Campaign.Id.ToString();
                await _realtime.BroadcastTokenMovedToStage(campaignId, sourceStageId, portal.TargetStageId.ToString(), tokenDto, originClientId);
                return tokenDto;
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de traverser le portail.", ex); }
        }

        public async Task<ICollection<WallDto>> GetWalls(Guid stageId)
        {
            try
            {
                var walls = await _mapRepository.FetchWallsByStageAsync(stageId);
                return _mapper.Map<ICollection<WallDto>>(walls);
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de récupérer les murs.", ex); }
        }

        public async Task<WallDto> CreateWall(Guid stageId, WallDto dto, string? originClientId)
        {
            try
            {
                var stage = await _mapRepository.FetchMapStageByIdAsync(stageId)
                    ?? throw new AppException("Stage introuvable.", 404);

                var wall = new Wall
                {
                    MapStageId = stageId,
                    X1 = dto.X1,
                    Y1 = dto.Y1,
                    X2 = dto.X2,
                    Y2 = dto.Y2,
                    Type = string.IsNullOrWhiteSpace(dto.Type) ? "solid" : dto.Type,
                    IsDoorOpen = dto.IsDoorOpen,
                    SoundPreset = dto.SoundPreset,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow,
                };

                var created = await _mapRepository.CreateWallAsync(wall);
                var result = _mapper.Map<WallDto>(created);

                if (originClientId != null)
                    await _realtime.BroadcastWallCreated(stageId.ToString(), result, originClientId);

                return result;
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de créer le mur.", ex); }
        }

        public async Task<WallDto> UpdateWall(Guid wallId, WallDto dto, string? originClientId)
        {
            try
            {
                var wall = await _mapRepository.FetchWallByIdAsync(wallId)
                    ?? throw new AppException("Mur introuvable.", 404);

                wall.X1 = dto.X1;
                wall.Y1 = dto.Y1;
                wall.X2 = dto.X2;
                wall.Y2 = dto.Y2;
                wall.Type = dto.Type;
                wall.IsDoorOpen = dto.IsDoorOpen;
                wall.IsDoorLocked = dto.IsDoorLocked;
                wall.SoundPreset = dto.SoundPreset;
                wall.UpdatedAt = DateTime.UtcNow;

                await _mapRepository.UpdateWallAsync(wall);
                var result = _mapper.Map<WallDto>(wall);

                if (originClientId != null)
                    await _realtime.BroadcastWallUpdated(wall.MapStageId.ToString(), result, originClientId);

                return result;
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de mettre à jour le mur.", ex); }
        }

        public async Task<WallDto> SetDoorOpenAsPlayer(Guid wallId, bool isOpen, string? originClientId)
        {
            var wall = await _mapRepository.FetchWallByIdAsync(wallId)
                ?? throw new AppException("Mur introuvable.", 404);
            if (wall.Type != "door" && wall.Type != "window")
                throw new AppException("Seul le MJ peut modifier ce mur.", 403);
            if (wall.Type == "door" && wall.IsDoorLocked)
                throw new AppException("Cette porte est verrouillée.", 403);

            wall.IsDoorOpen = isOpen;
            wall.UpdatedAt = DateTime.UtcNow;
            await _mapRepository.UpdateWallAsync(wall);
            var result = _mapper.Map<WallDto>(wall);
            if (originClientId != null)
                await _realtime.BroadcastWallUpdated(wall.MapStageId.ToString(), result, originClientId);
            return result;
        }

        public async Task DeleteWall(Guid wallId, string? originClientId)
        {
            try
            {
                var wall = await _mapRepository.FetchWallByIdAsync(wallId)
                    ?? throw new AppException("Mur introuvable.", 404);

                var stageId = wall.MapStageId.ToString();
                await _mapRepository.DeleteWallAsync(wall);

                if (originClientId != null)
                    await _realtime.BroadcastWallDeleted(stageId, wallId.ToString(), originClientId);
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de supprimer le mur.", ex); }
        }

        public async Task<ICollection<LightSourceDto>> GetLightSources(Guid stageId)
        {
            try
            {
                var lights = await _mapRepository.FetchLightSourcesByStageAsync(stageId);
                return _mapper.Map<ICollection<LightSourceDto>>(lights);
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de récupérer les sources lumineuses.", ex); }
        }

        public async Task<LightSourceDto> CreateLightSource(Guid stageId, LightSourceDto dto, string? originClientId)
        {
            try
            {
                _ = await _mapRepository.FetchMapStageByIdAsync(stageId)
                    ?? throw new AppException("Stage introuvable.", 404);

                var light = new LightSource
                {
                    MapStageId = stageId,
                    PositionX = dto.PositionX,
                    PositionY = dto.PositionY,
                    Label = dto.Label,
                    ColorHex = string.IsNullOrWhiteSpace(dto.ColorHex) ? "#ffc864" : dto.ColorHex,
                    RangeMeters = dto.RangeMeters,
                    AttenuationMeters = dto.AttenuationMeters,
                    Intensity = dto.Intensity,
                    Animation = string.IsNullOrWhiteSpace(dto.Animation) ? "none" : dto.Animation,
                    IsActive = dto.IsActive,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow,
                };

                var created = await _mapRepository.CreateLightSourceAsync(light);
                var result = _mapper.Map<LightSourceDto>(created);

                if (originClientId != null)
                    await _realtime.BroadcastLightCreated(stageId.ToString(), result, originClientId);

                return result;
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de créer la source lumineuse.", ex); }
        }

        public async Task<LightSourceDto> UpdateLightSource(Guid lightId, LightSourceDto dto, string? originClientId)
        {
            try
            {
                var light = await _mapRepository.FetchLightSourceByIdAsync(lightId)
                    ?? throw new AppException("Source lumineuse introuvable.", 404);

                light.PositionX = dto.PositionX;
                light.PositionY = dto.PositionY;
                light.Label = dto.Label;
                light.ColorHex = string.IsNullOrWhiteSpace(dto.ColorHex) ? "#ffc864" : dto.ColorHex;
                light.RangeMeters = dto.RangeMeters;
                light.AttenuationMeters = dto.AttenuationMeters;
                light.Intensity = dto.Intensity;
                light.Animation = string.IsNullOrWhiteSpace(dto.Animation) ? "none" : dto.Animation;
                light.IsActive = dto.IsActive;
                light.UpdatedAt = DateTime.UtcNow;

                await _mapRepository.UpdateLightSourceAsync(light);
                var result = _mapper.Map<LightSourceDto>(light);

                if (originClientId != null)
                    await _realtime.BroadcastLightUpdated(light.MapStageId.ToString(), result, originClientId);

                return result;
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de mettre à jour la source lumineuse.", ex); }
        }

        public async Task DeleteLightSource(Guid lightId, string? originClientId)
        {
            try
            {
                var light = await _mapRepository.FetchLightSourceByIdAsync(lightId)
                    ?? throw new AppException("Source lumineuse introuvable.", 404);

                var stageId = light.MapStageId.ToString();
                await _mapRepository.DeleteLightSourceAsync(light);

                if (originClientId != null)
                    await _realtime.BroadcastLightDeleted(stageId, lightId.ToString(), originClientId);
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de supprimer la source lumineuse.", ex); }
        }

        public async Task UpdateTimeOfDay(Guid stageId, float timeOfDay, string? originClientId)
        {
            try
            {
                var stage = await _mapRepository.FetchMapStageByIdAsync(stageId)
                    ?? throw new AppException("Stage introuvable.", 404);

                stage.TimeOfDay = Math.Clamp(timeOfDay, 0f, 24f);
                stage.UpdatedAt = DateTime.UtcNow;
                await _mapRepository.UpdateMapStageAsync(stage);

                if (originClientId != null)
                    await _realtime.BroadcastTimeOfDayChanged(stageId.ToString(), stage.TimeOfDay, originClientId);
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de mettre à jour l'heure.", ex); }
        }

        public async Task UpdateWeather(Guid stageId, string weatherType, float intensity, float? windAngle, string? originClientId)
        {
            try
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
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de mettre à jour la météo.", ex); }
        }
    }
}
