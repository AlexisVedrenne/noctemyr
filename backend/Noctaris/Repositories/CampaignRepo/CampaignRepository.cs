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
            var campaign = await _context.Campaigns
                .Include(c => c.CampaignUserRoles)
                    .ThenInclude(r => r.User)
                        .ThenInclude(u => u.Picture)
                .Include(c => c.Maps)
                    .ThenInclude(m => m.Stages)
                .SingleOrDefaultAsync(c => c.Id == id);
            if (campaign != null)
                campaign.Cover = await _mediaRepository.GetLinkedMediaAsync(campaign.Id, "Campaign");
            return campaign;
        }

        public Task<Campaign?> FetchWithWorldOwnerAsync(Guid id) =>
            _context.Campaigns
                .Include(c => c.World)
                    .ThenInclude(w => w.Owner)
                .SingleOrDefaultAsync(c => c.Id == id);

        public async Task<Guid> CreateCampaignAsync(Campaign campaign)
        {
            if (campaign == null)
                throw new ArgumentNullException(nameof(campaign));

            _context.Campaigns.Add(campaign);
            await _context.SaveChangesAsync();
            return campaign.Id;
        }

        public async Task<ICollection<Campaign>> FetchAllByIdUserAsync(Guid id)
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

        public async Task<ICollection<Campaign>> FetchAllSharedByIdUserAsync(Guid userId)
        {
            // The world's owner runs the table: the home page names them ("GM: pseudo", OwnerDto only).
            var campaigns = await _context.Campaigns
                .Include(c => c.World)
                    .ThenInclude(w => w.Owner)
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

        public async Task UpdateCampaignAsync(Campaign campaign)
        {
            if (campaign == null)
                throw new ArgumentNullException(nameof(campaign));

            var existing = await FetchCampaignByIdAsync(campaign.Id)
                ?? throw new AppException("Campagne introuvable.", 404);

            existing.Name = campaign.Name;
            existing.Description = campaign.Description;
            existing.Tags = campaign.Tags;
            existing.IsPublic = campaign.IsPublic;
            existing.CoverId = campaign.CoverId;
            existing.UpdatedAt = DateTime.UtcNow;

            _context.Campaigns.Update(existing);
            await _context.SaveChangesAsync();
        }

        public async Task SetActiveStageAsync(Guid campaignId, Guid? stageId)
        {
            var campaign = await _context.Campaigns.FindAsync(campaignId)
                ?? throw new AppException("Campagne introuvable.", 404);
            campaign.ActiveStageId = stageId;
            campaign.ActiveStageChangedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();
        }

        public async Task DeleteCampaignAsync(Guid id)
        {
            var existing = await FetchCampaignByIdAsync(id)
                ?? throw new AppException("Campagne introuvable.", 404);

            _context.Campaigns.Remove(existing);
            await _context.SaveChangesAsync();
        }

        public async Task AddMemberAsync(Guid campaignId, Guid userId, CampaignRole role)
        {
            _context.CampaignRoles.Add(new CampaignUserRole
            {
                Id = Guid.NewGuid(),
                CampaignId = campaignId,
                UserId = userId,
                Name = role,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
            });
            await _context.SaveChangesAsync();
        }

        public async Task AddPlayerAsync(Campaign campaign, User player, CampaignRole role)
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

        public async Task RemovePlayerAsync(Guid campaignId, Guid userId)
        {
            var role = await _context.CampaignRoles
                .FirstOrDefaultAsync(r => r.CampaignId == campaignId && r.UserId == userId)
                ?? throw new AppException("Ce joueur n'est pas dans la campagne.", 404);

            _context.CampaignRoles.Remove(role);
            await _context.SaveChangesAsync();
        }

        public async Task UpdatePlayerRoleAsync(Guid campaignId, Guid userId, CampaignRole role)
        {
            var existing = await _context.CampaignRoles
                .FirstOrDefaultAsync(r => r.CampaignId == campaignId && r.UserId == userId)
                ?? throw new AppException("Ce joueur n'est pas dans la campagne.", 404);

            existing.Name = role;
            existing.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();
        }

        public async Task UpdatePlayerProfileAsync(Guid campaignId, Guid userId, string? color, string? pronouns)
        {
            var existing = await _context.CampaignRoles
                .FirstOrDefaultAsync(r => r.CampaignId == campaignId && r.UserId == userId)
                ?? throw new AppException("Ce joueur n'est pas dans la campagne.", 404);

            existing.Color = color;
            existing.Pronouns = pronouns;
            existing.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();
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
            return await _context.CampaignRoles
                .Include(r => r.User)
                    .ThenInclude(u => u.Picture)
                .Where(r => r.CampaignId == campaignId)
                .ToListAsync();
        }

        public async Task UpdateStatusAsync(Guid id, CampaignStatus status)
        {
            var campaign = await _context.Campaigns.FindAsync(id)
                ?? throw new AppException("Campagne introuvable.", 404);
            campaign.Status = status;
            campaign.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();
        }

        public async Task UpdateAmbianceAsync(Guid id, string? ambianceKey)
        {
            var campaign = await _context.Campaigns.FindAsync(id)
                ?? throw new AppException("Campagne introuvable.", 404);
            campaign.AmbianceKey = ambianceKey;
            campaign.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();
        }

        public async Task UpdateGameSystemConfigAsync(Guid id, string config)
        {
            var campaign = await _context.Campaigns.FindAsync(id)
                ?? throw new AppException("Campagne introuvable.", 404);
            campaign.GameSystemConfig = config;
            campaign.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();
        }

        public async Task<(string? GameSystemKey, string? GameSystemConfig, string? SettingsJson)> GetSheetRulesAsync(Guid id)
        {
            var c = await _context.Campaigns.Where(c => c.Id == id)
                .Select(c => new { c.GameSystemKey, c.GameSystemConfig, c.SettingsJson })
                .FirstOrDefaultAsync();
            return (c?.GameSystemKey, c?.GameSystemConfig, c?.SettingsJson);
        }

        public async Task<string?> GetSettingsJsonAsync(Guid id)
        {
            return await _context.Campaigns
                .Where(c => c.Id == id)
                .Select(c => c.SettingsJson)
                .FirstOrDefaultAsync();
        }

        public async Task UpdateSettingsAsync(Guid id, string settingsJson)
        {
            var campaign = await _context.Campaigns.FindAsync(id)
                ?? throw new AppException("Campagne introuvable.", 404);
            campaign.SettingsJson = settingsJson;
            campaign.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();
        }

        public async Task<bool> IsCampaignAccessibleAsync(Guid campaignId, Guid userId)
        {
            return await _context.CampaignRoles.AnyAsync(r => r.CampaignId == campaignId && r.UserId == userId)
                || await _context.Campaigns.AnyAsync(c => c.Id == campaignId && c.World.Owner.Id == userId);
        }
    }
}
