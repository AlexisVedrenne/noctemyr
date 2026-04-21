using Noctaris.DTOs.Map;

namespace Noctaris.Services.MjNote
{
    public interface IMjNoteService
    {
        Task<MjNoteDto?> GetAsync(Guid mapStageId, Guid userId);
        Task<MjNoteDto> UpsertAsync(UpsertMjNoteDto dto, Guid userId);
    }
}
