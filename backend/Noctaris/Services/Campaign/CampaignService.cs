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
using Noctaris.Services.GameSystemDefinitions;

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
        private readonly IGameSystemDefinitionService _gameSystems;

        public CampaignService(ICampaignRepository campaignRepository, IWorldRepository worldRepository, IUserRepository userRepository, ICharacterRepository characterRepository, IMapper mapper, IRealtimeNotifier realtime, IGameSystemDefinitionService gameSystems)
        {
            _gameSystems = gameSystems;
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
            if (!await _campaignRepository.IsCampaignAccessibleAsync(id, userId))
                throw new AppException("Accès refusé.", 403);

            var campaign = await _campaignRepository.FetchCampaignByIdAsync(id)
                ?? throw new AppException("Campagne introuvable.", 404);
            return _mapper.Map<CampaignDto>(campaign);
        }

        public async Task<Guid> CreateCampaign(CampaignDto campaignDto, Guid userId)
        {
            var campaign = new Campaign
            {
                Name = campaignDto.Name,
                Description = campaignDto.Description,
                GameSystemKey = !string.IsNullOrEmpty(campaignDto.GameSystemKey) ? campaignDto.GameSystemKey : "simple-jdr",
            };
            // Hidden, deprecated, code-less or unknown systems are not offered: the screen filters, the server decides.
            await _gameSystems.EnsureOfferableAsync(campaign.GameSystemKey);
            var world = await _worldRepository.FetchWorldByIdAsync(campaignDto.World.Id)
                ?? throw new AppException("Cet univers n'existe pas.", 404);

            if (world.Owner.Id != userId)
                throw new AppException("Vous ne pouvez pas ajouter une campagne sur un monde qui ne vous appartient pas.", 403);

            campaign.World = world;
            return await _campaignRepository.CreateCampaignAsync(campaign);
        }

        public async Task<Object> FetchAllByIdUser(Guid id)
        {
            var campaigns = await _campaignRepository.FetchAllByIdUserAsync(id);
            var sharedCampaign = await _campaignRepository.FetchAllSharedByIdUserAsync(id);
            return new
            {
                owned = _mapper.Map<ICollection<CampaignDto>>(campaigns),
                shared = _mapper.Map<ICollection<CampaignDto>>(sharedCampaign)
            };
        }

        public async Task UpdateCampaign(CampaignDto campaignDto, Guid userId)
        {
            if (campaignDto.Id == Guid.Empty)
                throw new AppException("L'id doit être fourni");

            if (!await IsAuthorizedToManage(campaignDto.Id, userId))
                throw new AppException("Vous n'êtes pas autorisé à modifier cette campagne.", 403);

            var campaign = await _campaignRepository.FetchCampaignByIdAsync(campaignDto.Id)
                ?? throw new AppException("Campagne introuvable.", 404);

            campaign.Name = campaignDto.Name ?? campaign.Name;
            campaign.Description = campaignDto.Description;
            campaign.Tags = campaignDto.Tags ?? string.Empty;
            campaign.IsPublic = campaignDto.IsPublic;
            campaign.CoverId = campaignDto.CoverMediaFileId;
            // The sheets follow the system chosen at creation: it cannot change afterwards.
            if (!string.IsNullOrEmpty(campaignDto.GameSystemKey) && campaignDto.GameSystemKey != campaign.GameSystemKey)
                throw new AppException("Le système de jeu d'une campagne ne peut pas être changé.", 400);
            await _campaignRepository.UpdateCampaignAsync(campaign);
        }

        public async Task DeleteCampaign(Guid id, Guid userId)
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

        public async Task AddPlayer(Guid campaignId, Guid playerId, Guid currentUserId, string? role)
        {
            if (!await IsAuthorizedToManage(campaignId, currentUserId))
                throw new AppException("Vous n'êtes pas autorisé à gérer les joueurs de cette campagne.", 403);

            var campaign = await _campaignRepository.FetchCampaignByIdAsync(campaignId)
                ?? throw new AppException("La campagne n'existe pas.", 404);

            var player = await _userRepository.GetByIdAsync(playerId)
                ?? throw new AppException("Ce joueur n'existe pas.");

            CampaignRole campaignRole = CampaignRole.Player;
            if (!string.IsNullOrEmpty(role))
                Enum.TryParse<CampaignRole>(role, out campaignRole);

            await _campaignRepository.AddPlayerAsync(campaign, player, campaignRole);
        }

        public async Task RemovePlayer(Guid campaignId, Guid playerId, Guid currentUserId)
        {
            if (!await IsAuthorizedToManage(campaignId, currentUserId))
                throw new AppException("Vous n'êtes pas autorisé à gérer les joueurs de cette campagne.", 403);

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

        public async Task UpdatePlayerRole(Guid campaignId, Guid playerId, Guid currentUserId, string role)
        {
            if (!await IsAuthorizedToManage(campaignId, currentUserId))
                throw new AppException("Vous n'êtes pas autorisé à modifier les rôles de cette campagne.", 403);

            if (!Enum.TryParse<CampaignRole>(role, out var campaignRole))
                throw new AppException($"Rôle invalide : {role}.", 400);

            await _campaignRepository.UpdatePlayerRoleAsync(campaignId, playerId, campaignRole);
        }

        public async Task UpdatePlayerProfile(Guid campaignId, Guid playerId, Guid currentUserId, string? color, string? pronouns)
        {
            if (!await IsAuthorizedToManage(campaignId, currentUserId))
                throw new AppException("Vous n'êtes pas autorisé à modifier ce joueur.", 403);

            await _campaignRepository.UpdatePlayerProfileAsync(campaignId, playerId, color, pronouns);
        }

        public async Task<string> GetMyRole(Guid campaignId, Guid userId)
        {
            var campaign = await _campaignRepository.FetchCampaignByIdAsync(campaignId)
                ?? throw new AppException("Campagne introuvable.", 404);

            var world = await _worldRepository.FetchWorldByIdAsync(campaign.WorldId);
            if (world?.Owner?.Id == userId) return "Owner";

            var role = await _campaignRepository.GetUserRoleAsync(campaignId, userId);
            return role?.Name.ToString() ?? "Player";
        }

        public async Task<ICollection<CampaignPlayerDto>> FetchAllPlayerInCampaign(Guid campaignId, Guid userId)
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

        public async Task UpdateSettings(Guid id, CampaignSettingsDto dto, Guid userId, string originClientId)
        {
            if (!await IsAuthorizedToManage(id, userId))
                throw new AppException("Vous n'êtes pas autorisé à modifier cette campagne.", 403);

            var json = JsonSerializer.Serialize(dto);
            await _campaignRepository.UpdateSettingsAsync(id, json);
            await _realtime.BroadcastCampaignSettingsChanged(id.ToString(), json, originClientId);
        }

        public async Task UpdateCampaignStatus(Guid id, string status, Guid userId, string originClientId)
        {
            if (!await IsAuthorizedToManage(id, userId))
                throw new AppException("Vous n'êtes pas autorisé à modifier le statut de cette campagne.", 403);

            if (!Enum.TryParse<CampaignStatus>(status, out var newStatus))
                throw new AppException($"Statut invalide : {status}.", 400);

            await _campaignRepository.UpdateStatusAsync(id, newStatus);
            await _realtime.BroadcastCampaignStatusChanged(id.ToString(), status, originClientId);
        }
    }
}
