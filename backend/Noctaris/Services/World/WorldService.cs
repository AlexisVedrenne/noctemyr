using AutoMapper;
using Noctaris.DTOs.User;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.LoreRepo;
using Noctaris.Repositories.TimelineRepo;
using Noctaris.Repositories.UserRepo;
using Noctaris.Repositories.WorldRepo;

namespace Noctaris.Services.WorldService
{
    public class WorldService : IWorldService
    {
        private readonly IMapper _mapper;
        private readonly IWorldRepository _worldRepository;
        private readonly IUserRepository _userRepository;
        private readonly ILoreRepository _loreRepository;
        private readonly ITimelineRepository _timelineRepository;

        public WorldService(IWorldRepository worldRepository, IUserRepository userRepository, IMapper mapper,
            ILoreRepository loreRepository, ITimelineRepository timelineRepository)
        {
            _mapper = mapper;
            _worldRepository = worldRepository;
            _userRepository = userRepository;
            _loreRepository = loreRepository;
            _timelineRepository = timelineRepository;
        }

        public async Task<WorldDto> FetchWorldById(Guid id, Guid userId)
        {
            if (!await _worldRepository.IsWorldAccessibleAsync(id, userId))
                throw new AppException("Accès refusé.", 403);

            var world = await _worldRepository.FetchWorldByIdAsync(id);
            WorldDto worldDto = _mapper.Map<WorldDto>(world);
            if (worldDto != null)
            {
                return worldDto;
            }
            else
            {
                throw new AppException("Univers introuvable.", 404);
            }
        }

        public async Task<Guid> CreateWorld(WorldDto worldDto, Guid ownerId)
        {
            var world = new Noctaris.Entities.World
            {
                Name = worldDto.Name,
                Description = worldDto.Description,
            };

            // Owner is always the authenticated caller, never taken from the request body.
            User? owner = await _userRepository.GetByIdAsync(ownerId);

            if(owner == null)
            {
                throw new AppException("Cette utilisateur n'existe pas.", 404);
            }

            world.Owner = owner;

            Guid id = await _worldRepository.CreateWorldAsync(world);
            return id;
        }

        public async Task<Object> FetchAllByIdUser(Guid id)
        {
            var worlds = await _worldRepository.FetchAllByIdUserAsync(id);
            var sharedWorld = await _worldRepository.FetchAllSharedByIdUserAsync(id);
            var owned = _mapper.Map<ICollection<WorldDto>>(worlds);
            var shared = _mapper.Map<ICollection<WorldDto>>(sharedWorld);
            // The home page shows how much each world holds, as its reader sees it:
            // everything for its owner, public entries (and their own drafts) for the others.
            await FillCountsAsync(owned, null);
            await FillCountsAsync(shared, id);
            return new { owned, shared };
        }

        private async Task FillCountsAsync(ICollection<WorldDto> worlds, Guid? reader)
        {
            var ids = worlds.Select(w => w.Id).ToList();
            var lore = await _loreRepository.CountByWorldsAsync(ids, reader);
            var events = await _timelineRepository.CountByWorldsAsync(ids, publicOnly: reader.HasValue);
            foreach (var w in worlds)
            {
                w.LoreCount = lore.GetValueOrDefault(w.Id);
                w.EventCount = events.GetValueOrDefault(w.Id);
            }
        }
        public async Task UpdateWorld(WorldDto worldDto, Guid userId)
        {
            if(worldDto.Id == Guid.Empty)
            {
                throw new AppException("L'id doit être fourni");
            }
            // Check the stored owner, never the owner sent in the request body.
            var existing = await _worldRepository.FetchWorldByIdAsync(worldDto.Id)
                ?? throw new AppException("Univers introuvable.", 404);
            if (existing.Owner.Id != userId)
                throw new AppException("Vous ne pouvez pas modifier un univers qui ne vous appartient pas.", 403);
            var world = _mapper.Map<Noctaris.Entities.World>(worldDto);
            await _worldRepository.UpdateWorldAsync(world);
        }
        public async Task DeleteWorld(Guid id,Guid userId)
        {
            if (id == Guid.Empty)
            {
                throw new AppException("L'id doit être fourni");
            }
            var world = await _worldRepository.FetchWorldByIdAsync(id)
                ?? throw new AppException("Univers introuvable.", 404);
            if (world.Owner.Id != userId)
                throw new AppException("Vous n'êtes pas le propriétaire de cet univers.", 403);
            await _worldRepository.DeleteWorldAsync(id);
        }
        /// <summary>
        /// Who plays in the world, as other members may see them: identity only
        /// (OwnerDto), never e-mail or account roles.
        /// </summary>
        public async Task<ICollection<OwnerDto>> FetchWorldPlayerAsync(Guid idWorld, Guid userId)
        {
            var world = await _worldRepository.FetchWorldByIdAsync(idWorld);
            if (world == null) throw new AppException("Univers introuvable.", 404);
            // Members (owner or player of one of its campaigns) see who plays in the world.
            if (world.Owner.Id != userId && !await _worldRepository.IsWorldAccessibleAsync(idWorld, userId))
                throw new AppException("Accès refusé.", 403);

            var users = await _worldRepository.FetchWorldPlayerAsync(idWorld);
            return _mapper.Map<ICollection<OwnerDto>>(users);
        }
    }
}
