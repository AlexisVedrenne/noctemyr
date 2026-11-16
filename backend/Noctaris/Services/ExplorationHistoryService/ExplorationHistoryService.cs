using System.Text.Json;
using Noctaris.DTOs.Exploration;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.ExplorationHistoryRepo;

namespace Noctaris.Services.ExplorationHistoryService
{
    public class ExplorationHistoryService : IExplorationHistoryService
    {
        private readonly IExplorationHistoryRepository _repository;

        private static readonly JsonSerializerOptions _jsonOptions = new()
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        };

        public ExplorationHistoryService(IExplorationHistoryRepository repository)
        {
            _repository = repository;
        }

        public async Task<ExplorationHistoryDto?> FetchAsync(Guid characterId, Guid mapStageId)
        {
            var entity = await _repository.FetchByCharacterAndStageAsync(characterId, mapStageId);
            if (entity == null) return null;
            return ToDto(entity);
        }

        public async Task<ExplorationHistoryDto> UpsertAsync(ExplorationHistoryDto dto)
        {
            var existing = await _repository.FetchByCharacterAndStageAsync(dto.CharacterId, dto.MapStageId);

            if (existing == null)
            {
                var entity = new ExplorationHistory
                {
                    CharacterId = dto.CharacterId,
                    MapStageId = dto.MapStageId,
                    ExploredCirclesJson = SerializeCircles(dto.ExplorationCircles),
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow,
                };
                var created = await _repository.CreateAsync(entity);
                return ToDto(created);
            }
            else
            {
                existing.ExploredCirclesJson = SerializeCircles(dto.ExplorationCircles);
                existing.UpdatedAt = DateTime.UtcNow;
                await _repository.UpdateAsync(existing);
                return ToDto(existing);
            }
        }

        public async Task<ExplorationHistoryDto> UpdateAsync(ExplorationHistoryDto dto)
        {
            var entity = await _repository.FetchByCharacterAndStageAsync(dto.CharacterId, dto.MapStageId)
                ?? throw new AppException("Historique d'exploration introuvable.", 404);

            entity.ExploredCirclesJson = SerializeCircles(dto.ExplorationCircles);
            entity.UpdatedAt = DateTime.UtcNow;
            await _repository.UpdateAsync(entity);
            return ToDto(entity);
        }

        public async Task DeleteAsync(Guid characterId, Guid mapStageId)
        {
            var entity = await _repository.FetchByCharacterAndStageAsync(characterId, mapStageId)
                ?? throw new AppException("Historique d'exploration introuvable.", 404);

            await _repository.DeleteAsync(entity);
        }

        public async Task ResetByStageAsync(Guid mapStageId)
        {
            await _repository.DeleteByStageAsync(mapStageId);
        }

        private static string SerializeCircles(List<ExplorationCircleDto> circles)
        {
            return JsonSerializer.Serialize(circles, _jsonOptions);
        }

        private static List<ExplorationCircleDto> DeserializeCircles(string json)
        {
            if (string.IsNullOrWhiteSpace(json) || json == "[]")
                return new List<ExplorationCircleDto>();

            return JsonSerializer.Deserialize<List<ExplorationCircleDto>>(json, _jsonOptions)
                   ?? new List<ExplorationCircleDto>();
        }

        private static ExplorationHistoryDto ToDto(ExplorationHistory entity)
        {
            return new ExplorationHistoryDto
            {
                Id = entity.Id,
                CharacterId = entity.CharacterId,
                MapStageId = entity.MapStageId,
                ExplorationCircles = DeserializeCircles(entity.ExploredCirclesJson),
                UpdatedAt = entity.UpdatedAt,
                CreatedAt = entity.CreatedAt,
            };
        }
    }
}
