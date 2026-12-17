using AutoMapper;
using Noctaris.DTOs.Map;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.CampaignRepo;
using Noctaris.Repositories.MapRepo;
using Noctaris.Repositories.TokenRepo;
using Noctaris.Services.MediaService;
using Noctaris.Services.Realtime;

namespace Noctaris.Services.MapService
{
    /// <summary>Light sources of a stage.</summary>
    public interface ILightService
    {
        Task<ICollection<LightSourceDto>> GetLightSources(Guid stageId);
        Task<LightSourceDto> CreateLightSource(Guid stageId, LightSourceDto dto, string? originClientId);
        Task<LightSourceDto> UpdateLightSource(Guid lightId, LightSourceDto dto, string? originClientId);
        Task DeleteLightSource(Guid lightId, string? originClientId);
        Task<ICollection<LightSourceDto>> SetAnimations(Guid mapId, LightAnimationBatchDto dto, string? originClientId);
    }

    public class LightService : ILightService
    {
        private readonly IMapper _mapper;
        private readonly IMapRepository _mapRepository;
        private readonly IRealtimeNotifier _realtime;

        public LightService(IMapper mapper, IMapRepository mapRepository, IRealtimeNotifier realtime)
        {
            _mapper = mapper;
            _mapRepository = mapRepository;
            _realtime = realtime;
        }

        public async Task<ICollection<LightSourceDto>> GetLightSources(Guid stageId)
        {
            var lights = await _mapRepository.FetchLightSourcesByStageAsync(stageId);
            return _mapper.Map<ICollection<LightSourceDto>>(lights);
        }

        public async Task<LightSourceDto> CreateLightSource(Guid stageId, LightSourceDto dto, string? originClientId)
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
                AnimationSpeed = Math.Clamp(dto.AnimationSpeed, 0f, 1f),
                AnimationIntensity = Math.Clamp(dto.AnimationIntensity, 0f, 1f),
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

        public async Task<LightSourceDto> UpdateLightSource(Guid lightId, LightSourceDto dto, string? originClientId)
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
            light.AnimationSpeed = Math.Clamp(dto.AnimationSpeed, 0f, 1f);
            light.AnimationIntensity = Math.Clamp(dto.AnimationIntensity, 0f, 1f);
            light.IsActive = dto.IsActive;
            light.UpdatedAt = DateTime.UtcNow;

            await _mapRepository.UpdateLightSourceAsync(light);
            var result = _mapper.Map<LightSourceDto>(light);

            if (originClientId != null)
                await _realtime.BroadcastLightUpdated(light.MapStageId.ToString(), result, originClientId);

            return result;
        }

        /// <summary>Animations known by the client (pixi/lightAnimations.ts, LIGHT_ANIMATIONS).</summary>
        public static readonly IReadOnlySet<string> KnownAnimations = new HashSet<string>
        {
            "none", "torch", "fire", "flicker", "pulse", "breathe", "magic", "strobe", "emergency", "waves", "chroma", "ghost",
        };

        public const int MaxBatchSize = 1000;

        public async Task<ICollection<LightSourceDto>> SetAnimations(Guid mapId, LightAnimationBatchDto dto, string? originClientId)
        {
            var items = dto.Items ?? new();
            if (items.Count == 0)
                throw new AppException("Aucune lumière à modifier.", 400);
            if (items.Count > MaxBatchSize)
                throw new AppException("Trop de lumières en une fois.", 400);
            if (items.Any(i => !KnownAnimations.Contains(i.Animation ?? "")))
                throw new AppException("Animation inconnue.", 400);

            var lights = await _mapRepository.FetchLightSourcesByMapAsync(mapId);
            var byId = lights.ToDictionary(l => l.Id);
            if (items.Any(i => !byId.ContainsKey(i.LightId)))
                throw new AppException("Source lumineuse introuvable.", 404);

            var changed = new List<LightSource>();
            var now = DateTime.UtcNow;
            foreach (var item in items)
            {
                var light = byId[item.LightId];
                light.Animation = item.Animation;
                light.AnimationSpeed = Math.Clamp(item.AnimationSpeed, 0f, 1f);
                light.AnimationIntensity = Math.Clamp(item.AnimationIntensity, 0f, 1f);
                light.UpdatedAt = now;
                changed.Add(light);
            }

            await _mapRepository.SaveChangesAsync();
            var result = _mapper.Map<ICollection<LightSourceDto>>(changed);

            if (originClientId != null)
                foreach (var light in result)
                    await _realtime.BroadcastLightUpdated(light.MapStageId.ToString(), light, originClientId);

            return result;
        }

        public async Task DeleteLightSource(Guid lightId, string? originClientId)
        {
            var light = await _mapRepository.FetchLightSourceByIdAsync(lightId)
                ?? throw new AppException("Source lumineuse introuvable.", 404);

            var stageId = light.MapStageId.ToString();
            await _mapRepository.DeleteLightSourceAsync(light);

            if (originClientId != null)
                await _realtime.BroadcastLightDeleted(stageId, lightId.ToString(), originClientId);
        }
    }
}
