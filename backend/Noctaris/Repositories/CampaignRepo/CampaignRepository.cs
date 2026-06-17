using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.MediaRepo;

namespace Noctaris.Repositories.CampaignRepo
{
    public class CampaignRepository : ICampaignRepository
    {
        private readonly NoctarisContext _context;
        private readonly IMediaRepository _mediaRepository;

        public CampaignRepository(NoctarisContext context, IMediaRepository mediaRepository)
        {
            _context = context;
            _mediaRepository = mediaRepository;
        }

        public async Task<Campaign?> FetchCampaignByIdAsync(Guid id)
        {
            try
            {
                var campaign = await _context.Campaigns
                    .Include(c => c.CampaignUserRoles)
                        .ThenInclude(r => r.User)
                            .ThenInclude(u => u.Picture)
                    .Include(c => c.Maps)
                        .ThenInclude(m => m.Stages)
                    .Include(c => c.Messages)
                    .SingleOrDefaultAsync(c => c.Id == id);
                if (campaign != null)
                    campaign.Cover = await _mediaRepository.GetLinkedMediaAsync(campaign.Id, "Campaign");
                return campaign;
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la récupération d'une campagne", ex);
            }
        }

        public async Task<Guid> CreateCampaignAsync(Campaign campaign)
        {
            try
            {
                if (campaign == null)
                    throw new ArgumentNullException(nameof(campaign));

                _context.Campaigns.Add(campaign);
                await _context.SaveChangesAsync();
                return campaign.Id;
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors de la création : {ex.Message}", ex);
            }
        }

        public async Task<ICollection<Campaign>> FetchAllByIdUserAsync(Guid id)
        {
            try
            {
                var campaigns = await _context.Campaigns
                    .Include(c => c.World)
                    .Include(c => c.Maps)
                    .Include(c => c.CampaignUserRoles)
                        .ThenInclude(r => r.User)
                    .Where(c => c.World.Owner.Id == id)
                    .ToListAsync();
                await _mediaRepository.LoadLinkedMediaAsync(campaigns, "Campaign", (c, file) => c.Cover = file);
                return campaigns;
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur : {ex.Message}", ex);
            }
        }

        public async Task<ICollection<Campaign>> FetchAllSharedByIdUserAsync(Guid userId)
        {
            try
            {
                var campaigns = await _context.Campaigns
                    .Include(c => c.World)
                    .Include(c => c.Maps)
                    .Include(c => c.CampaignUserRoles)
                        .ThenInclude(r => r.User)
                    .Where(c =>
                        c.World.Owner.Id != userId &&
                        c.CampaignUserRoles.Any(r => r.UserId == userId))
                    .ToListAsync();
                await _mediaRepository.LoadLinkedMediaAsync(campaigns, "Campaign", (c, file) => c.Cover = file);
                return campaigns;
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors de la récupération des campagnes partagées : {ex.Message}", ex);
            }
        }

        public async Task UpdateCampaignAsync(Campaign campaign)
        {
            try
            {
                if (campaign == null)
                    throw new ArgumentNullException(nameof(campaign));

                var existing = await FetchCampaignByIdAsync(campaign.Id)
                    ?? throw new Exception("Campagne introuvable.");

                existing.Name = campaign.Name;
                existing.Description = campaign.Description;
                existing.Tags = campaign.Tags;
                existing.IsPublic = campaign.IsPublic;
                existing.CoverId = campaign.CoverId;
                existing.UpdatedAt = DateTime.UtcNow;

                _context.Campaigns.Update(existing);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors de la mise à jour : {ex.Message}", ex);
            }
        }

        public async Task SetActiveStageAsync(Guid campaignId, Guid stageId)
        {
            try
            {
                var campaign = await _context.Campaigns.FindAsync(campaignId)
                    ?? throw new Exception("Campagne introuvable.");
                campaign.ActiveStageId = stageId;
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors de la mise à jour du stage actif : {ex.Message}", ex);
            }
        }

        public async Task DeleteCampaignAsync(Guid id)
        {
            try
            {
                var existing = await FetchCampaignByIdAsync(id)
                    ?? throw new Exception("Campagne introuvable.");

                _context.Campaigns.Remove(existing);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors de la suppression : {ex.Message}", ex);
            }
        }

        public async Task AddPlayerAsync(Campaign campaign, User player, CampaignRole role)
        {
            try
            {
                var existing = await _context.CampaignRoles
                    .FirstOrDefaultAsync(r => r.CampaignId == campaign.Id && r.UserId == player.Id);

                if (existing != null)
                {
                    existing.Name = role;
                    existing.UpdatedAt = DateTime.UtcNow;
                }
                else
                {
                    _context.CampaignRoles.Add(new CampaignUserRole
                    {
                        CampaignId = campaign.Id,
                        UserId = player.Id,
                        Name = role,
                    });
                }

                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors de l'ajout du joueur : {ex.Message}", ex);
            }
        }

        public async Task RemovePlayerAsync(Guid campaignId, Guid userId)
        {
            try
            {
                var role = await _context.CampaignRoles
                    .FirstOrDefaultAsync(r => r.CampaignId == campaignId && r.UserId == userId)
                    ?? throw new AppException("Ce joueur n'est pas dans la campagne.", 404);

                _context.CampaignRoles.Remove(role);
                await _context.SaveChangesAsync();
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors du retrait du joueur : {ex.Message}", ex);
            }
        }

        public async Task UpdatePlayerRoleAsync(Guid campaignId, Guid userId, CampaignRole role)
        {
            try
            {
                var existing = await _context.CampaignRoles
                    .FirstOrDefaultAsync(r => r.CampaignId == campaignId && r.UserId == userId)
                    ?? throw new AppException("Ce joueur n'est pas dans la campagne.", 404);

                existing.Name = role;
                existing.UpdatedAt = DateTime.UtcNow;
                await _context.SaveChangesAsync();
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors de la mise à jour du rôle : {ex.Message}", ex);
            }
        }

        public async Task UpdatePlayerProfileAsync(Guid campaignId, Guid userId, string? color, string? pronouns)
        {
            try
            {
                var existing = await _context.CampaignRoles
                    .FirstOrDefaultAsync(r => r.CampaignId == campaignId && r.UserId == userId)
                    ?? throw new AppException("Ce joueur n'est pas dans la campagne.", 404);

                existing.Color = color;
                existing.Pronouns = pronouns;
                existing.UpdatedAt = DateTime.UtcNow;
                await _context.SaveChangesAsync();
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception($"Erreur lors de la mise à jour du profil : {ex.Message}", ex); }
        }

        public async Task<CampaignUserRole?> GetUserRoleAsync(Guid campaignId, Guid userId)
        {
            return await _context.CampaignRoles
                .FirstOrDefaultAsync(r => r.CampaignId == campaignId && r.UserId == userId);
        }

        public async Task<User?> GetWorldOwnerAsync(Guid campaignId)
        {
            var campaign = await _context.Campaigns
                .Include(c => c.World).ThenInclude(w => w.Owner)
                .SingleOrDefaultAsync(c => c.Id == campaignId);
            return campaign?.World?.Owner;
        }

        public async Task<ICollection<CampaignUserRole>> FetchAllUserRolesInCampaign(Guid campaignId)
        {
            try
            {
                return await _context.CampaignRoles
                    .Include(r => r.User)
                        .ThenInclude(u => u.Picture)
                    .Where(r => r.CampaignId == campaignId)
                    .ToListAsync();
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors de la récupération des joueurs : {ex.Message}", ex);
            }
        }

        public async Task UpdateStatusAsync(Guid id, CampaignStatus status)
        {
            try
            {
                var campaign = await _context.Campaigns.FindAsync(id)
                    ?? throw new AppException("Campagne introuvable.", 404);
                campaign.Status = status;
                campaign.UpdatedAt = DateTime.UtcNow;
                await _context.SaveChangesAsync();
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors de la mise à jour du statut : {ex.Message}", ex);
            }
        }

        public async Task UpdateSettingsAsync(Guid id, string settingsJson)
        {
            try
            {
                var campaign = await _context.Campaigns.FindAsync(id)
                    ?? throw new AppException("Campagne introuvable.", 404);
                campaign.SettingsJson = settingsJson;
                campaign.UpdatedAt = DateTime.UtcNow;
                await _context.SaveChangesAsync();
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception($"Erreur lors de la mise à jour des paramètres : {ex.Message}", ex); }
        }

        public async Task<bool> IsCampaignAccessibleAsync(Guid campaignId, Guid userId)
        {
            return await _context.CampaignRoles.AnyAsync(r => r.CampaignId == campaignId && r.UserId == userId)
                || await _context.Campaigns.AnyAsync(c => c.Id == campaignId && c.World.Owner.Id == userId);
        }
    }
}
