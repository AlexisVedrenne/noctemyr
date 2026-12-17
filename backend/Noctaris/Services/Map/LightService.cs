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
