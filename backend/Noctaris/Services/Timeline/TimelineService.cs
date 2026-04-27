using Noctaris.DTOs.World;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.TimelineRepo;
using Noctaris.Repositories.WorldRepo;

namespace Noctaris.Services.Timeline
{
    public class TimelineService : ITimelineService
    {
        private readonly ITimelineRepository _repo;
        private readonly IWorldRepository _worldRepo;

        public TimelineService(ITimelineRepository repo, IWorldRepository worldRepo)
        {
            _repo = repo;
            _worldRepo = worldRepo;
        }

        public async Task<ICollection<TimelineEventDto>> FetchByWorldAsync(Guid worldId, bool isOwner)
        {
            var events = await _repo.FetchByWorldAsync(worldId, publicOnly: !isOwner);
            return events.Select(ToDto).ToList();
        }

        public async Task<TimelineEventDto> CreateAsync(CreateTimelineEventDto dto, Guid requestingUserId)
        {
            await CheckOwnerAsync(dto.WorldId, requestingUserId);

            if (string.IsNullOrWhiteSpace(dto.Title))
                throw new AppException("Le titre ne peut pas être vide.", 400);

            var evt = new TimelineEvent
            {
                Id = Guid.NewGuid(),
                WorldId = dto.WorldId,
                FictiveDate = dto.FictiveDate ?? string.Empty,
                SortOrder = dto.SortOrder,
                Title = dto.Title.Trim(),
                Description = dto.Description ?? string.Empty,
                IsPublic = dto.IsPublic,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
            };

            var created = await _repo.CreateAsync(evt);
            return ToDto(created);
        }

        public async Task<TimelineEventDto> UpdateAsync(Guid worldId, UpdateTimelineEventDto dto, Guid requestingUserId)
        {
            await CheckOwnerAsync(worldId, requestingUserId);

            var evt = await _repo.FetchByIdAsync(dto.Id)
                ?? throw new AppException("Événement introuvable.", 404);

            if (evt.WorldId != worldId)
                throw new AppException("Événement non lié à cet univers.", 400);

            if (string.IsNullOrWhiteSpace(dto.Title))
                throw new AppException("Le titre ne peut pas être vide.", 400);

            evt.FictiveDate = dto.FictiveDate ?? string.Empty;
            evt.SortOrder = dto.SortOrder;
            evt.Title = dto.Title.Trim();
            evt.Description = dto.Description ?? string.Empty;
            evt.IsPublic = dto.IsPublic;

            var updated = await _repo.UpdateAsync(evt);
            return ToDto(updated);
        }

        public async Task DeleteAsync(Guid worldId, Guid eventId, Guid requestingUserId)
        {
            await CheckOwnerAsync(worldId, requestingUserId);

            var evt = await _repo.FetchByIdAsync(eventId)
                ?? throw new AppException("Événement introuvable.", 404);

            if (evt.WorldId != worldId)
                throw new AppException("Événement non lié à cet univers.", 400);

            await _repo.DeleteAsync(evt);
        }

        private async Task CheckOwnerAsync(Guid worldId, Guid userId)
        {
            var world = await _worldRepo.FetchWorldByIdAsync(worldId)
                ?? throw new AppException("Univers introuvable.", 404);
            if (world.Owner.Id != userId)
                throw new AppException("Accès refusé.", 403);
        }

        private static TimelineEventDto ToDto(TimelineEvent e) => new()
        {
            Id = e.Id,
            WorldId = e.WorldId,
            FictiveDate = e.FictiveDate,
            SortOrder = e.SortOrder,
            Title = e.Title,
            Description = e.Description,
            IsPublic = e.IsPublic,
            CreatedAt = e.CreatedAt,
            UpdatedAt = e.UpdatedAt,
        };
    }
}
