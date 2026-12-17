using AutoMapper;
using Noctaris.DTOs.Map;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.MapRepo;
using Noctaris.Services.Realtime;

namespace Noctaris.Services.MapService
{
    /// <summary>Roofs (covered areas) of a stage: the weather does not fall under them.</summary>
    public interface IRoofService
    {
        Task<ICollection<RoofDto>> GetRoofs(Guid stageId);
        Task<RoofDto> CreateRoof(Guid stageId, RoofDto dto, string originClientId);
        Task<RoofDto> UpdateRoof(Guid roofId, RoofDto dto, string originClientId);
        Task DeleteRoof(Guid roofId, string originClientId);
    }

    public class RoofService : IRoofService
    {
        public const int MinPoints = 3;
        public const int MaxPoints = 64;

        private readonly IMapper _mapper;
        private readonly IMapRepository _mapRepository;
        private readonly IRealtimeNotifier _realtime;

        public RoofService(IMapper mapper, IMapRepository mapRepository, IRealtimeNotifier realtime)
        {
            _mapper = mapper;
            _mapRepository = mapRepository;
            _realtime = realtime;
        }

        public async Task<ICollection<RoofDto>> GetRoofs(Guid stageId)
            => _mapper.Map<ICollection<RoofDto>>(await _mapRepository.FetchRoofsByStageAsync(stageId));

        public async Task<RoofDto> CreateRoof(Guid stageId, RoofDto dto, string originClientId)
        {
            _ = await _mapRepository.FetchMapStageByIdAsync(stageId)
                ?? throw new AppException("Stage introuvable.", 404);
            var roof = new Roof
            {
                MapStageId = stageId,
                Points = ValidPoints(dto.Points),
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
            };
            var created = await _mapRepository.CreateRoofAsync(roof);
            var result = _mapper.Map<RoofDto>(created);
            await _realtime.BroadcastRoofCreated(stageId.ToString(), result, originClientId);
            return result;
        }

        public async Task<RoofDto> UpdateRoof(Guid roofId, RoofDto dto, string originClientId)
        {
            var roof = await _mapRepository.FetchRoofByIdAsync(roofId)
                ?? throw new AppException("Toit introuvable.", 404);
            roof.Points = ValidPoints(dto.Points);
            roof.UpdatedAt = DateTime.UtcNow;
            await _mapRepository.UpdateRoofAsync(roof);
            var result = _mapper.Map<RoofDto>(roof);
            await _realtime.BroadcastRoofUpdated(roof.MapStageId.ToString(), result, originClientId);
            return result;
        }

        public async Task DeleteRoof(Guid roofId, string originClientId)
        {
            var roof = await _mapRepository.FetchRoofByIdAsync(roofId)
                ?? throw new AppException("Toit introuvable.", 404);
            var stageId = roof.MapStageId.ToString();
            await _mapRepository.DeleteRoofAsync(roof);
            await _realtime.BroadcastRoofDeleted(stageId, roofId.ToString(), originClientId);
        }

        /// <summary>3 to 64 finite corners, else 400.</summary>
        private static List<RoofPoint> ValidPoints(List<RoofPointDto>? points)
        {
            if (points is null || points.Count < MinPoints || points.Count > MaxPoints)
                throw new AppException("Un toit a besoin de 3 à 64 points.", 400);
            if (points.Any(p => !float.IsFinite(p.X) || !float.IsFinite(p.Y)))
                throw new AppException("Point de toit invalide.", 400);
            return points.Select(p => new RoofPoint { X = p.X, Y = p.Y }).ToList();
        }
    }
}
