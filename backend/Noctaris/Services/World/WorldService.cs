using AutoMapper;
using Noctaris.DTOs.User;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.UserRepo;
using Noctaris.Repositories.WorldRepo;

namespace Noctaris.Services.WorldService
{
    public class WorldService : IWorldService
    {
        private readonly IMapper _mapper;
        private readonly IWorldRepository _worldRepository;
        private readonly IUserRepository _userRepository;

        public WorldService(IWorldRepository worldRepository,IUserRepository userRepository,IMapper mapper)
        {
            _mapper = mapper;
            _worldRepository = worldRepository;
            _userRepository = userRepository;
        }

        public async Task<WorldDto> FetchWorldById(Guid id, Guid userId)
        {
            try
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
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer l'univers",ex);
            }
        }

        public async Task<Guid> CreateWorld(WorldDto worldDto, Guid ownerId)
        {
            try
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
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de créer l'univers.", ex);
            }
        }

        public async Task<Object> FetchAllByIdUser(Guid id)
        {
            try
            {
                var worlds = await _worldRepository.FetchAllByIdUserAsync(id);
                var sharedWorld = await _worldRepository.FetchAllSharedByIdUserAsync(id);
                var data = new { owned = _mapper.Map<ICollection<WorldDto>>(worlds), shared = _mapper.Map<ICollection<WorldDto>>(sharedWorld) };

                return data;
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer les univers.", ex);
            }
        }
        public async Task UpdateWorld(WorldDto worldDto, Guid userId)
        {
            try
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
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer les univers.", ex);
            }
        }
        public async Task DeleteWorld(Guid id,Guid userId)
        {
            try
            {
                if (id == Guid.Empty)
                {
                    throw new AppException("L'id doit être fourni");
                }
                var world = await _worldRepository.FetchWorldByIdAsync(id);
                if(world.Owner.Id != userId)
                {
                    throw new AppException("Vous n'êtes pas le propriétaire de cette univers");
                }
                await _worldRepository.DeleteWorldAsync(id);
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer les univers.", ex);
            }
        }
        public async Task<ICollection<UserDto>> FetchWorldPlayerAsync(Guid idWorld, Guid userId)
        {
            try
            {
                var world = await _worldRepository.FetchWorldByIdAsync(idWorld);
                if (world == null) throw new AppException("Univers introuvable.", 404);
                if (world.Owner.Id != userId) throw new AppException("Accès refusé.", 403);

                var users = await _worldRepository.FetchWorldPlayerAsync(idWorld);
                return _mapper.Map<ICollection<UserDto>>(users);
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer les univers.", ex);
            }
        }
    }
}
