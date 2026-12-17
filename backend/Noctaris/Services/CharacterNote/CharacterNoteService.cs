using Noctaris.DTOs.CharacterNote;
using Noctaris.Exceptions;
using Noctaris.Repositories.CharacterNoteRepo;
using Noctaris.Services.Access;
using Noctaris.Services.Realtime;
using NoteEntity = Noctaris.Entities.CharacterNote;

namespace Noctaris.Services.CharacterNote
{
    public interface ICharacterNoteService
    {
        Task<List<CharacterNoteDto>> FetchAsync(Guid characterId, Guid userId, Guid? campaignId);
        Task<CharacterNoteDto> CreateAsync(Guid characterId, Guid userId, Guid? campaignId, SaveCharacterNoteDto dto, string originClientId);
        Task<CharacterNoteDto> UpdateAsync(Guid noteId, Guid userId, SaveCharacterNoteDto dto, string originClientId);
        Task DeleteAsync(Guid noteId, Guid userId, string originClientId);
    }

    /// <summary>
    /// Notes of a character in a campaign. Reading: private notes = their author and the campaign's GMs;
    /// shared notes = every member. Writing a new note = who controls the character (its player, the GM);
    /// editing or deleting = its author only.
    /// </summary>
    public class CharacterNoteService : ICharacterNoteService
    {
        public const int MaxTitle = 200;
        public const int MaxContent = 100_000;

        private readonly ICharacterNoteRepository _repo;
        private readonly ICampaignAccessService _access;
        private readonly IRealtimeNotifier _realtime;

        public CharacterNoteService(ICharacterNoteRepository repo, ICampaignAccessService access, IRealtimeNotifier realtime)
        {
            _repo = repo;
            _access = access;
            _realtime = realtime;
        }

        public static CharacterNoteDto ToDto(NoteEntity n) => new()
        {
            Id = n.Id,
            CharacterId = n.CharacterId,
            CampaignId = n.CampaignId,
            AuthorId = n.AuthorId,
            AuthorPseudo = n.Author?.Pseudo ?? string.Empty,
            Title = n.Title,
            Content = n.Content,
            IsShared = n.IsShared,
            IsPinned = n.IsPinned,
            CreatedAt = n.CreatedAt,
            UpdatedAt = n.UpdatedAt,
        };

        private static (string Title, string Content) Validate(SaveCharacterNoteDto dto)
        {
            var title = (dto.Title ?? string.Empty).Trim();
            if (title.Length == 0) throw new AppException("Le titre ne peut pas être vide.", 400);
            if (title.Length > MaxTitle) throw new AppException("Le titre est trop long.", 400);
            var content = dto.Content ?? string.Empty;
            if (content.Length > MaxContent) throw new AppException("La note est trop longue.", 400);
            return (title, content);
        }

        public async Task<List<CharacterNoteDto>> FetchAsync(Guid characterId, Guid userId, Guid? campaignId)
        {
            var (contextId, isGm) = await _access.EnsureCharacterMemberAsync(characterId, userId, campaignId);
            var notes = await _repo.FetchVisibleAsync(characterId, contextId, userId, isGm);
            return notes.Select(ToDto).ToList();
        }

        public async Task<CharacterNoteDto> CreateAsync(Guid characterId, Guid userId, Guid? campaignId, SaveCharacterNoteDto dto, string originClientId)
        {
            var contextId = await _access.EnsureCanControlCharacterAsync(characterId, userId, campaignId: campaignId);
            var (title, content) = Validate(dto);
            var note = await _repo.CreateAsync(new NoteEntity
            {
                Id = Guid.NewGuid(),
                CharacterId = characterId,
                CampaignId = contextId,
                AuthorId = userId,
                Title = title,
                Content = content,
                IsShared = dto.IsShared,
                IsPinned = dto.IsPinned,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
            });
            var result = ToDto(note);
            await _realtime.BroadcastCharacterNoteSaved(contextId.ToString(), result, originClientId,
                await _access.IsGameMasterAsync(contextId, userId));
            return result;
        }

        private async Task<NoteEntity> FetchOwnAsync(Guid noteId, Guid userId)
        {
            var note = await _repo.FetchByIdAsync(noteId) ?? throw new AppException("Note introuvable.", 404);
            // Still a member of the campaign (a removed player cannot touch their old notes).
            await _access.EnsureMemberAsync(note.CampaignId, userId);
            if (note.AuthorId != userId) throw new AppException("Seul l'auteur peut modifier cette note.", 403);
            return note;
        }

        public async Task<CharacterNoteDto> UpdateAsync(Guid noteId, Guid userId, SaveCharacterNoteDto dto, string originClientId)
        {
            var note = await FetchOwnAsync(noteId, userId);
            var (title, content) = Validate(dto);
            note.Title = title;
            note.Content = content;
            note.IsShared = dto.IsShared;
            note.IsPinned = dto.IsPinned;
            note.UpdatedAt = DateTime.UtcNow;
            await _repo.UpdateAsync(note);
            var result = ToDto(note);
            await _realtime.BroadcastCharacterNoteSaved(note.CampaignId.ToString(), result, originClientId,
                await _access.IsGameMasterAsync(note.CampaignId, userId));
            return result;
        }

        public async Task DeleteAsync(Guid noteId, Guid userId, string originClientId)
        {
            var note = await FetchOwnAsync(noteId, userId);
            await _repo.DeleteAsync(note);
            await _realtime.BroadcastCharacterNoteDeleted(note.CampaignId.ToString(), note.CharacterId.ToString(), note.Id.ToString(), originClientId);
        }
    }
}
