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
    /// <summary>Walls, doors and windows of a stage.</summary>
    public interface IWallService
    {
        Task<ICollection<WallDto>> GetWalls(Guid stageId);
        Task<WallDto> CreateWall(Guid stageId, WallDto dto, string? originClientId);
        Task<WallDto> UpdateWall(Guid wallId, WallDto dto, string? originClientId);
        /// <summary>Player-safe door/window toggle: only IsDoorOpen changes, locked doors refuse.</summary>
        Task<WallDto> SetDoorOpenAsPlayer(Guid wallId, bool isOpen, string? originClientId);
        Task DeleteWall(Guid wallId, string? originClientId);
    }

    public class WallService : IWallService
    {
        private readonly IMapper _mapper;
        private readonly IMapRepository _mapRepository;
        private readonly IRealtimeNotifier _realtime;

        public WallService(IMapper mapper, IMapRepository mapRepository, IRealtimeNotifier realtime)
        {
            _mapper = mapper;
            _mapRepository = mapRepository;
            _realtime = realtime;
        }

        public async Task<ICollection<WallDto>> GetWalls(Guid stageId)
        {
            var walls = await _mapRepository.FetchWallsByStageAsync(stageId);
            return _mapper.Map<ICollection<WallDto>>(walls);
        }

        public async Task<WallDto> CreateWall(Guid stageId, WallDto dto, string? originClientId)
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
                // Kept on creation too: "Undo" after a deletion puts back a locked door as it was.
                IsDoorLocked = dto.IsDoorLocked,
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

        public async Task<WallDto> UpdateWall(Guid wallId, WallDto dto, string? originClientId)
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

        public async Task<WallDto> SetDoorOpenAsPlayer(Guid wallId, bool isOpen, string? originClientId)
        {
            var wall = await _mapRepository.FetchWallByIdAsync(wallId)
                ?? throw new AppException("Mur introuvable.", 404);
            if (wall.Type != "door" && wall.Type != "window")
                throw new AppException("Seul le MJ peut modifier ce mur.", 403);
            if (wall.IsDoorLocked)
                throw new AppException(wall.Type == "window" ? "Cette fenêtre est verrouillée." : "Cette porte est verrouillée.", 403);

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
            var wall = await _mapRepository.FetchWallByIdAsync(wallId)
                ?? throw new AppException("Mur introuvable.", 404);

            var stageId = wall.MapStageId.ToString();
            await _mapRepository.DeleteWallAsync(wall);

            if (originClientId != null)
                await _realtime.BroadcastWallDeleted(stageId, wallId.ToString(), originClientId);
        }
    }
}
