using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;
using Noctaris.Exceptions;

namespace Noctaris.Repositories.CampaignRepo
{
    public class CampaignRepository : ICampaignRepository
    {
        private readonly NoctarisContext _context;

        public CampaignRepository(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<Campaign?> FetchCampaignByIdAsync(Guid id)
        {
            try
            {
                return await _context.Campaigns
                                            .Include(c => c.Players)
                                            .Include(c => c.Maps)
                                                .ThenInclude(m=>m.Stages)
                                            .Include(c => c.Messages)
                                            .SingleOrDefaultAsync(c => c.Id == id);
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la récupérationd d'un monde", ex);
            }

        }
        public async Task<Object?> FetchPlayerInCampaingnByIdAsync(Guid id)
        {
            try
            {
                return await _context.Campaigns
                                            .SingleOrDefaultAsync(c => c.Players.Any(p=>p.Id == id));
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la récupérationd d'un monde", ex);
            }

        }

        public async Task<Guid> CreateCampaignAsync(Campaign campaign)
        {
            try
            {
                if (campaign == null)
                    throw new ArgumentNullException(nameof(campaign), "L'objet Campaign ne peut pas être nul.");

                _context.Campaigns.Add(campaign);
                await _context.SaveChangesAsync();

                return campaign.Id;
            }
            catch (Exception ex)
            {
                // Erreur inattendue
                throw new Exception($"Une erreur est survenue : {ex.Message}",ex);
            }
        }

        public async Task<ICollection<Campaign>> FetchAllByIdUserAsync(Guid id)
        {
            try
            {
                return await _context.Campaigns
                    .Include(c => c.World)
                    .Include(c => c.Maps)
                    .Include(c => c.Players)
                    .Where(c => c.World.Owner.Id == id)
                    .ToListAsync();
            }
            catch (Exception ex)
            {
                throw new Exception($"Une erreur est survenue : {ex.Message}", ex);
            }
        }

        public async Task<ICollection<Campaign>> FetchAllSharedByIdUserAsync(Guid userId)
        {
            try
            {
                return await _context.Campaigns
                    .Include(c => c.World)
                    .Include(c => c.Maps)
                    .Include(c => c.Players)
                    .Where(c =>
                        c.World.Owner.Id != userId &&                               
                        c.Players.Any(p => p.Id == userId)
                    )
                    .ToListAsync();

            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors de la récupération des univers partagés : {ex.Message}", ex);
            }
        }
        public async Task UpdateCampaignAsync(Campaign campaign)
        {
            try
            {
                if (campaign == null)
                    throw new ArgumentNullException(nameof(campaign), "L'objet Campaign ne peut pas être nul.");

                var existingCampaign = await this.FetchCampaignByIdAsync(campaign.Id);

                if (existingCampaign == null)
                    throw new Exception("L'univers spécifié est introuvable.");

                existingCampaign.Name = campaign.Name;
                existingCampaign.Description = campaign.Description;
                existingCampaign.UpdatedAt = DateTime.UtcNow;

                _context.Campaigns.Update(existingCampaign);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors de la mise à jour de l'univers : {ex.Message}", ex);
            }
        }
        public async Task DeleteCampaignAsync(Guid id)
        {
            try
            {
                if (id == null)
                {
                    throw new ArgumentNullException(nameof(id), "L'id ne peut pas être nul.");
                }

                var existingCampaign = await this.FetchCampaignByIdAsync(id);

                if (existingCampaign == null)
                    throw new Exception("L'univers spécifié est introuvable.");


                _context.Campaigns.Remove(existingCampaign);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors de la mise à jour de l'univers : {ex.Message}", ex);
            }
        }
        public async Task AddPlayerAsync(Campaign campaign, User player)
        {
            try
            {
                if (campaign == null)
                    throw new ArgumentNullException(nameof(campaign), "L'objet Campaign ne peut pas être nul.");

                if (player == null)
                    throw new ArgumentNullException(nameof(User), "L'objet User ne peut pas être nul.");

                campaign.Players.Add(player);

                _context.Campaigns.Update(campaign);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors de la mise à jour de l'univers : {ex.Message}", ex);
            }
        }
        public async Task RemovePlayerAsync(Campaign campaign, User player)
        {
            try
            {
                if (campaign == null)
                    throw new ArgumentNullException(nameof(campaign), "L'objet Campaign ne peut pas être nul.");

                if (player == null)
                    throw new ArgumentNullException(nameof(User), "L'objet User ne peut pas être nul.");

                campaign.Players.Remove(player);
                _context.Campaigns.Update(campaign);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors du retrait du joueur : {ex.Message}", ex);
            }
        }
        public async Task<ICollection<User>> FetchAllUserInCampaign(Guid campaignId)
        {
            try
            {
                var campaign = await this.FetchCampaignByIdAsync(campaignId);
                return campaign.Players ?? new List<User>();
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors de la récupération des utilisateurs de la campagne : {ex.Message}", ex);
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
    }
}
