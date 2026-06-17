using AutoMapper;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using System.Text.Json;
using Noctaris.Exceptions;
using Noctaris.Repositories.WorldRepo;
using Noctaris.Repositories.CampaignRepo;
using Noctaris.Repositories.UserRepo;
using Noctaris.Repositories.CharacterRepo;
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

        private async Task<bool> IsAuthorizedToManage(Guid campaignId, Guid userId)
        {
            var campaign = await _campaignRepository.FetchCampaignByIdAsync(campaignId);
            if (campaign == null) return false;
            var world = await _worldRepository.FetchWorldByIdAsync(campaign.WorldId);
            if (world?.Owner?.Id == userId) return true;
            var role = await _campaignRepository.GetUserRoleAsync(campaignId, userId);
            return role?.Name == CampaignRole.GameMaster;
        }

        public async Task<CampaignDto> FetchCampaignById(Guid id, Guid userId)
        {
            try
            {
                if (!await _campaignRepository.IsCampaignAccessibleAsync(id, userId))
                    throw new AppException("Accès refusé.", 403);

                var campaign = await _campaignRepository.FetchCampaignByIdAsync(id)
                    ?? throw new AppException("Campagne introuvable.", 404);
                return _mapper.Map<CampaignDto>(campaign);
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de récupérer la campagne", ex); }
        }

        public async Task<Guid> CreateCampaign(CampaignDto campaignDto, Guid userId)
        {
            try
            {
                var campaign = new Campaign
                {
                    Name = campaignDto.Name,
                    Description = campaignDto.Description,
                    GameSystemKey = !string.IsNullOrEmpty(campaignDto.GameSystemKey) ? campaignDto.GameSystemKey : "simple-jdr",
                };

                var world = await _worldRepository.FetchWorldByIdAsync(campaignDto.World.Id)
                    ?? throw new AppException("Cet univers n'existe pas.", 404);

                if (world.Owner.Id != userId)
                    throw new AppException("Vous ne pouvez pas ajouter une campagne sur un monde qui ne vous appartient pas.", 401);

                campaign.World = world;
                return await _campaignRepository.CreateCampaignAsync(campaign);
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de créer la campagne.", ex); }
        }

        public async Task<Object> FetchAllByIdUser(Guid id)
        {
            try
            {
                var campaigns = await _campaignRepository.FetchAllByIdUserAsync(id);
                var sharedCampaign = await _campaignRepository.FetchAllSharedByIdUserAsync(id);
                return new
                {
                    owned = _mapper.Map<ICollection<CampaignDto>>(campaigns),
                    shared = _mapper.Map<ICollection<CampaignDto>>(sharedCampaign)
                };
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de récupérer les campagnes.", ex); }
        }

        public async Task UpdateCampaign(CampaignDto campaignDto, Guid userId)
        {
            try
            {
                if (campaignDto.Id == Guid.Empty)
                    throw new AppException("L'id doit être fourni");

                if (!await IsAuthorizedToManage(campaignDto.Id, userId))
                    throw new AppException("Vous n'êtes pas autorisé à modifier cette campagne.", 401);

                var campaign = await _campaignRepository.FetchCampaignByIdAsync(campaignDto.Id)
                    ?? throw new AppException("Campagne introuvable.", 404);

                campaign.Name = campaignDto.Name ?? campaign.Name;
                campaign.Description = campaignDto.Description;
                campaign.Tags = campaignDto.Tags ?? string.Empty;
                campaign.IsPublic = campaignDto.IsPublic;
                campaign.CoverId = campaignDto.CoverMediaFileId;
                if (!string.IsNullOrEmpty(campaignDto.GameSystemKey))
                    campaign.GameSystemKey = campaignDto.GameSystemKey;
                await _campaignRepository.UpdateCampaignAsync(campaign);
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de mettre à jour la campagne.", ex); }
        }

        public async Task DeleteCampaign(Guid id, Guid userId)
        {
            try
            {
                if (id == Guid.Empty)
                    throw new AppException("L'id doit être fourni");

                var campaign = await _campaignRepository.FetchCampaignByIdAsync(id)
                    ?? throw new AppException("Campagne introuvable.", 404);
                var world = await _worldRepository.FetchWorldByIdAsync(campaign.WorldId);

                if (world?.Owner?.Id != userId)
                    throw new AppException("Vous n'êtes pas le propriétaire de cette campagne");

                await _campaignRepository.DeleteCampaignAsync(id);
            }
            catch (AppException) { throw; }
            catch (Exception ex) { 
                throw new Exception("Impossible de supprimer la campagne.", ex); 
            }
        }

        public async Task AddPlayer(Guid campaignId, Guid playerId, Guid currentUserId, string? role)
        {
            try
            {
                if (!await IsAuthorizedToManage(campaignId, currentUserId))
                    throw new AppException("Vous n'êtes pas autorisé à gérer les joueurs de cette campagne.", 401);

                var campaign = await _campaignRepository.FetchCampaignByIdAsync(campaignId)
                    ?? throw new AppException("La campagne n'existe pas.", 404);

                var player = await _userRepository.GetByIdAsync(playerId)
                    ?? throw new AppException("Ce joueur n'existe pas.");

                CampaignRole campaignRole = CampaignRole.Player;
                if (!string.IsNullOrEmpty(role))
                    Enum.TryParse<CampaignRole>(role, out campaignRole);

                await _campaignRepository.AddPlayerAsync(campaign, player, campaignRole);
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible d'ajouter le joueur.", ex); }
        }

        public async Task RemovePlayer(Guid campaignId, Guid playerId, Guid currentUserId)
        {
            try
            {
                if (!await IsAuthorizedToManage(campaignId, currentUserId))
                    throw new AppException("Vous n'êtes pas autorisé à gérer les joueurs de cette campagne.", 401);

                var characters = await _characterRepository.FetchAllByCampaignIdAsync(campaignId);
                var ownedCharacters = characters.Where(c => c?.Owner?.Id == playerId).ToList();
                foreach (var character in ownedCharacters)
                {
                    character.Owner = null;
                    character.UpdatedAt = DateTime.UtcNow;
                    await _characterRepository.UpdateCharacterAsync(character);
                }

                await _campaignRepository.RemovePlayerAsync(campaignId, playerId);
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Erreur lors du retrait du joueur.", ex); }
        }

        public async Task UpdatePlayerRole(Guid campaignId, Guid playerId, Guid currentUserId, string role)
        {
            try
            {
                if (!await IsAuthorizedToManage(campaignId, currentUserId))
                    throw new AppException("Vous n'êtes pas autorisé à modifier les rôles de cette campagne.", 401);

                if (!Enum.TryParse<CampaignRole>(role, out var campaignRole))
                    throw new AppException($"Rôle invalide : {role}.", 400);

                await _campaignRepository.UpdatePlayerRoleAsync(campaignId, playerId, campaignRole);
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de mettre à jour le rôle.", ex); }
        }

        public async Task UpdatePlayerProfile(Guid campaignId, Guid playerId, Guid currentUserId, string? color, string? pronouns)
        {
            try
            {
                if (!await IsAuthorizedToManage(campaignId, currentUserId))
                    throw new AppException("Vous n'êtes pas autorisé à modifier ce joueur.", 401);

                await _campaignRepository.UpdatePlayerProfileAsync(campaignId, playerId, color, pronouns);
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de mettre à jour le profil joueur.", ex); }
        }

        public async Task<string> GetMyRole(Guid campaignId, Guid userId)
        {
            try
            {
                var campaign = await _campaignRepository.FetchCampaignByIdAsync(campaignId)
                    ?? throw new AppException("Campagne introuvable.", 404);

                var world = await _worldRepository.FetchWorldByIdAsync(campaign.WorldId);
                if (world?.Owner?.Id == userId) return "Owner";

                var role = await _campaignRepository.GetUserRoleAsync(campaignId, userId);
                return role?.Name.ToString() ?? "Player";
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de récupérer le rôle.", ex); }
        }

        public async Task<ICollection<CampaignPlayerDto>> FetchAllPlayerInCampaign(Guid campaignId, Guid userId)
        {
            try
            {
                if (!await _campaignRepository.IsCampaignAccessibleAsync(campaignId, userId))
                    throw new AppException("Accès refusé.", 403);

                var roles = await _campaignRepository.FetchAllUserRolesInCampaign(campaignId);
                var result = roles.Select(r => new CampaignPlayerDto
                {
                    Id = r.User.Id,
                    Pseudo = r.User.Pseudo,
                    FirstName = r.User.FirstName,
                    LastName = r.User.LastName,
                    CampaignRole = r.Name.ToString(),
                    Color = r.Color,
                    Pronouns = r.Pronouns,
                }).ToList();

                var worldOwner = await _campaignRepository.GetWorldOwnerAsync(campaignId);
                if (worldOwner != null && !result.Any(p => p.Id == worldOwner.Id))
                {
                    result.Add(new CampaignPlayerDto
                    {
                        Id = worldOwner.Id,
                        Pseudo = worldOwner.Pseudo,
                        FirstName = worldOwner.FirstName,
                        LastName = worldOwner.LastName,
                        CampaignRole = "MJ",
                    });
                }
                return result;
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de récupérer les joueurs.", ex); }
        }

        public async Task UpdateSettings(Guid id, CampaignSettingsDto dto, Guid userId, string originClientId)
        {
            try
            {
                if (!await IsAuthorizedToManage(id, userId))
                    throw new AppException("Vous n'êtes pas autorisé à modifier cette campagne.", 401);

                var json = JsonSerializer.Serialize(dto);
                await _campaignRepository.UpdateSettingsAsync(id, json);
                await _realtime.BroadcastCampaignSettingsChanged(id.ToString(), json, originClientId);
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de mettre à jour les paramètres.", ex); }
        }

        public async Task UpdateCampaignStatus(Guid id, string status, Guid userId, string originClientId)
        {
            try
            {
                if (!await IsAuthorizedToManage(id, userId))
                    throw new AppException("Vous n'êtes pas autorisé à modifier le statut de cette campagne.", 401);

                if (!Enum.TryParse<CampaignStatus>(status, out var newStatus))
                    throw new AppException($"Statut invalide : {status}.", 400);

                await _campaignRepository.UpdateStatusAsync(id, newStatus);
                await _realtime.BroadcastCampaignStatusChanged(id.ToString(), status, originClientId);
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Erreur lors de la mise à jour du statut.", ex); }
        }
    }
}
