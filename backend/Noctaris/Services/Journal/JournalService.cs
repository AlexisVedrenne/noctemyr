using AutoMapper;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.JournalRepo;
using Noctaris.Services.Access;
using Noctaris.Services.Realtime;

namespace Noctaris.Services.Journal
{
    public class JournalService : IJournalService
    {
        private readonly IJournalRepository _repo;
        private readonly IMapper _mapper;
        private readonly IRealtimeNotifier _realtime;
        private readonly ICampaignAccessService _access;

        public JournalService(IJournalRepository repo, IMapper mapper, IRealtimeNotifier realtime, ICampaignAccessService access)
        {
            _repo = repo;
            _mapper = mapper;
            _realtime = realtime;
            _access = access;
        }

        public async Task<ICollection<JournalEntryDto>> FetchByCampaignAsync(Guid campaignId, Guid userId)
        {
            var isGm = await _access.EnsureMemberAsync(campaignId, userId);
            var entries = await _repo.FetchByCampaignAsync(campaignId, publicOnly: !isGm);
            return _mapper.Map<ICollection<JournalEntryDto>>(entries);
        }

        public async Task<JournalEntryDto> CreateAsync(CreateJournalEntryDto dto, Guid authorId, string? originClientId)
        {
            await _access.EnsureGameMasterAsync(dto.CampaignId, authorId);
            if (string.IsNullOrWhiteSpace(dto.Title))
                throw new AppException("Le titre ne peut pas être vide.", 400);

            var entry = new JournalEntry
            {
                Id = Guid.NewGuid(),
                Title = dto.Title.Trim(),
                Content = dto.Content ?? string.Empty,
                SessionDate = dto.SessionDate.HasValue
                    ? DateTime.SpecifyKind(dto.SessionDate.Value, DateTimeKind.Utc)
                    : null,
                IsPublic = dto.IsPublic,
                CampaignId = dto.CampaignId,
                AuthorId = authorId,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
            };

            var created = await _repo.CreateAsync(entry);
            var result = _mapper.Map<JournalEntryDto>(created);
            await _realtime.BroadcastJournalEntryCreated(dto.CampaignId.ToString(), result, originClientId ?? string.Empty);
            return result;
        }

        public async Task<JournalEntryDto> UpdateAsync(UpdateJournalEntryDto dto, Guid userId, string? originClientId)
        {
            var entry = await _repo.FetchByIdAsync(dto.Id)
                ?? throw new AppException("Entrée introuvable.", 404);
            await _access.EnsureGameMasterAsync(entry.CampaignId, userId);

            if (string.IsNullOrWhiteSpace(dto.Title))
                throw new AppException("Le titre ne peut pas être vide.", 400);

            entry.Title = dto.Title.Trim();
            entry.Content = dto.Content ?? string.Empty;
            entry.SessionDate = dto.SessionDate.HasValue
                ? DateTime.SpecifyKind(dto.SessionDate.Value, DateTimeKind.Utc)
                : null;
            entry.IsPublic = dto.IsPublic;

            var updated = await _repo.UpdateAsync(entry);
            var result = _mapper.Map<JournalEntryDto>(updated);
            await _realtime.BroadcastJournalEntryUpdated(entry.CampaignId.ToString(), result, originClientId ?? string.Empty);
            return result;
        }

        public async Task DeleteAsync(Guid id, Guid userId, string? originClientId)
        {
            var entry = await _repo.FetchByIdAsync(id)
                ?? throw new AppException("Entrée introuvable.", 404);
            await _access.EnsureGameMasterAsync(entry.CampaignId, userId);

            var campaignId = entry.CampaignId.ToString();
            await _repo.DeleteAsync(entry);
            await _realtime.BroadcastJournalEntryDeleted(campaignId, id.ToString(), originClientId ?? string.Empty);
        }
    }
}
