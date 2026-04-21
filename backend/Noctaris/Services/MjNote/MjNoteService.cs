using AutoMapper;
using Noctaris.DTOs.Map;
using Noctaris.Repositories.MjNoteRepo;

namespace Noctaris.Services.MjNote
{
    public class MjNoteService : IMjNoteService
    {
        private readonly IMjNoteRepository _repo;
        private readonly IMapper _mapper;

        public MjNoteService(IMjNoteRepository repo, IMapper mapper)
        {
            _repo = repo;
            _mapper = mapper;
        }

        public async Task<MjNoteDto?> GetAsync(Guid mapStageId, Guid userId)
        {
            var note = await _repo.FetchAsync(mapStageId, userId);
            return note == null ? null : _mapper.Map<MjNoteDto>(note);
        }

        public async Task<MjNoteDto> UpsertAsync(UpsertMjNoteDto dto, Guid userId)
        {
            var note = await _repo.UpsertAsync(dto.MapStageId, userId, dto.Content);
            return _mapper.Map<MjNoteDto>(note);
        }
    }
}
