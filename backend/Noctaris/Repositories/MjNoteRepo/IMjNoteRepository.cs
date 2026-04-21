using Noctaris.Entities;

namespace Noctaris.Repositories.MjNoteRepo
{
    public interface IMjNoteRepository
    {
        Task<MjNote?> FetchAsync(Guid mapStageId, Guid userId);
        Task<MjNote> UpsertAsync(Guid mapStageId, Guid userId, string content);
    }
}
