using AutoMapper;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.WorldRepo;
using Noctaris.Repositories.CampaignRepo;
using Noctaris.Repositories.UserRepo;
using Noctaris.Repositories.CharacterRepo;
using Noctaris.DTOs.User;
using Noctaris.Services.Realtime;

namespace Noctaris.Services.CampaignService
{
    public class CampaignService : ICampaignService
    {
        private readonly IMapper _mapper;
        private readonly ICampaignRepository _campaignRepository;
        private readonly IWorldRepository _worldRepository;
        private readonly IUserRepository _userRepository;
        private readonly ICharacterRepository _characterRepository;
        private readonly IRealtimeNotifier _realtime;

        public CampaignService(ICampaignRepository campaignRepository, IWorldRepository worldRepository, IUserRepository userRepository, ICharacterRepository characterRepository, IMapper mapper, IRealtimeNotifier realtime)
        {
            _mapper = mapper;
            _campaignRepository = campaignRepository;
            _worldRepository = worldRepository;
            _userRepository = userRepository;
            _characterRepository = characterRepository;
            _realtime = realtime;
        }

        public async Task<CampaignDto> FetchCampaignById(Guid id)
        {
            try
            {
                var campaign = await _campaignRepository.FetchCampaignByIdAsync(id);
                CampaignDto campaignDto = _mapper.Map<CampaignDto>(campaign);
                if (campaignDto !=null)
                {
                    return campaignDto;
                }
                else
                {
                    throw new AppException("Campagne introuvable.", 404);
                }
               
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer la campagne", ex);
            }
        }

        public async Task<Guid> CreateCampaign(CampaignDto campaignDto,Guid userId)
        {
            try
            {
                var campaign = new Noctaris.Entities.Campaign
                {
                    Name = campaignDto.Name,
                    Description = campaignDto.Description,
                };

                Noctaris.Entities.World? world = await _worldRepository.FetchWorldByIdAsync(campaignDto.World.Id);

                if(world == null)
                {
                    throw new AppException("Cette campagne n'existe pas.", 404);
                }
                if(world.Owner.Id != userId)
                {
                    throw new AppException("Vous ne pouvez pas ajouter une campagne sur un monde qui ne vous appartiens pas.", 401);
                }
                campaign.World = world;

                Guid id = await _campaignRepository.CreateCampaignAsync(campaign);
                return id;
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de créer la campagne.", ex);
            }
        }

        public async Task<Object> FetchAllByIdUser(Guid id)
        {
            try
            {
                var campaigns = await _campaignRepository.FetchAllByIdUserAsync(id);
                var sharedCampaign = await _campaignRepository.FetchAllSharedByIdUserAsync(id);
                var data = new { owned = _mapper.Map<ICollection<CampaignDto>>(campaigns), shared = _mapper.Map<ICollection<CampaignDto>>(sharedCampaign) };

                return data;
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer les campagnes.", ex);
            }
        }
        public async Task UpdateCampaign(CampaignDto campaignDto,Guid userId)
        {
            try
            {
                if(campaignDto.Id == Guid.Empty)
                {
                    throw new AppException("L'id doit être fourni");
                }
                var world = await _worldRepository.FetchWorldByIdAsync(campaignDto.WorldId);
                if(world.Owner.Id != userId)
                {
                    throw new AppException("Vous ne pouvez pas modifier une campagne sur un monde qui ne vous appartiens pas.", 401);
                }
                var campaign = _mapper.Map<Campaign>(campaignDto);
                await _campaignRepository.UpdateCampaignAsync(campaign);

            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer les campagnes.", ex);
            }
        }
        public async Task DeleteCampaign(Guid id,Guid userId)
        {
            try
            {
                if (id == Guid.Empty)
                {
                    throw new AppException("L'id doit être fourni");
                }
                var campaign = await _campaignRepository.FetchCampaignByIdAsync(id);
                var world = await _worldRepository.FetchWorldByIdAsync(campaign.WorldId);
                if(world?.Owner?.Id != userId)
                {
                    throw new AppException("Vous n'êtes pas le propriétaire de cette campagne");
                }
                await _campaignRepository.DeleteCampaignAsync(id);
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer les campagnes.", ex);
            }
        }
        public async Task AddPlayer(Guid id, Guid userId,Guid currentUser)
        {
            try
            {
                if (id == Guid.Empty)
                {
                    throw new AppException("L'id doit être fourni");
                }
                Campaign? campaign = await _campaignRepository.FetchCampaignByIdAsync(id);
                if(campaign == null)
                {
                    throw new AppException("La campagne n'existe pas.",404);
                }
                World? world = await _worldRepository.FetchWorldByIdAsync(campaign.WorldId);
                User? player = await _userRepository.GetByIdAsync(userId);
                if (world?.Owner?.Id != currentUser)
                {
                    throw new AppException("Vous n'êtes pas le propriétaire de cette campagne");
                }
                if (player == null)
                {
                    throw new AppException("Ce joueur n'existe pas.");
                }
                await _campaignRepository.AddPlayerAsync(campaign, player);

            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer les campagnes.", ex);
            }
        }
        public async Task RemovePlayer(Guid id, Guid userId, Guid currentUser)
        {
            try
            {
                if (id == Guid.Empty)
                    throw new AppException("L'identifiant de la campagne doit être fourni.");

                // --- Récupération des entités ---
                var campaign = await _campaignRepository.FetchCampaignByIdAsync(id)
                    ?? throw new AppException("La campagne n'existe pas.");

                var world = await _worldRepository.FetchWorldByIdAsync(campaign.WorldId)
                    ?? throw new AppException("L'univers associé est introuvable.");

                var player = await _userRepository.GetByIdAsync(userId)
                    ?? throw new AppException("Le joueur spécifié n'existe pas.");

                // --- Vérification du propriétaire ---
                if (world.Owner?.Id != currentUser)
                    throw new AppException("Vous n'êtes pas autorisé à modifier cette campagne.");

                // --- Vérification d'un personnage lié ---
                var characters = await _characterRepository.FetchAllByCampaignIdAsync(campaign.Id);

           
                var ownedCharacters = characters
                    .Where(c => c?.Owner?.Id == userId)
                    .ToList();

                foreach (var character in ownedCharacters)
                {
                    // On retire simplement la relation
                    character.Owner = null;
                    character.UpdatedAt = DateTime.UtcNow;
                    await _characterRepository.UpdateCharacterAsync(character);
                }
                // --- Suppression du joueur de la campagne ---
                await _campaignRepository.RemovePlayerAsync(campaign, player);
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la suppression du joueur ou de son personnage.", ex);
            }
        }
        public async Task UpdateCampaignStatus(Guid id, string status, Guid userId, string originClientId)
        {
            try
            {
                var campaign = await _campaignRepository.FetchCampaignByIdAsync(id)
                    ?? throw new AppException("Campagne introuvable.", 404);
                var world = await _worldRepository.FetchWorldByIdAsync(campaign.WorldId)
                    ?? throw new AppException("Univers introuvable.", 404);
                if (world.Owner?.Id != userId)
                    throw new AppException("Vous n'êtes pas le propriétaire de cette campagne.", 401);
                if (!Enum.TryParse<CampaignStatus>(status, out var newStatus))
                    throw new AppException($"Statut invalide : {status}.", 400);
                await _campaignRepository.UpdateStatusAsync(id, newStatus);
                await _realtime.BroadcastCampaignStatusChanged(id.ToString(), status, originClientId);
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la mise à jour du statut.", ex);
            }
        }

        async public Task<ICollection<OwnerDto>> FetchAllPlayerInCampaign(Guid campaingId)
        {
            try
            {
                var campaign = await _campaignRepository.FetchCampaignByIdAsync(campaingId);
                if (campaign == null)
                {
                    throw new AppException("Campagne in trouvable",404);
                }
                var users = await _campaignRepository.FetchAllUserInCampaign(campaingId);
                return _mapper.Map<ICollection<OwnerDto>>(users);
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la suppression du joueur ou de son personnage.", ex);
            }
        }

    }
}
