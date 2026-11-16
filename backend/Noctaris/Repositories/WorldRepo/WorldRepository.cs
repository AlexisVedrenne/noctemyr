using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.MediaRepo;

namespace Noctaris.Repositories.WorldRepo
{
    public class WorldRepository : IWorldRepository
    {
        private readonly NoctarisContext _context;
        private readonly IMediaRepository _mediaRepository;

        public WorldRepository(NoctarisContext context,IMediaRepository mediaRepository)
        {
            _context = context;
            _mediaRepository= mediaRepository;
        }

        public async Task<World?> FetchWorldByIdAsync(Guid id)
        {
            var world = await _context.Worlds
                .Include(w => w.Owner)
                .Include(w => w.Campaigns)
                .SingleOrDefaultAsync(w => w.Id == id);
            if (world == null) return null;
            world.Cover = await _mediaRepository.GetLinkedMediaAsync(world.Id, "World");
            if (world.Campaigns?.Any() == true)
                await _mediaRepository.LoadLinkedMediaAsync(world.Campaigns, "Campaign", (c, file) => c.Cover = file);
            return world;
        }

        public async Task<Guid> CreateWorldAsync(World world)
        {
            try
            {
                if (world == null)
                    throw new ArgumentNullException(nameof(world), "L'objet World ne peut pas être nul.");

                _context.Worlds.Add(world);
                await _context.SaveChangesAsync();

                return world.Id;
            }
            catch (Exception ex)
            {
                // Erreur inattendue
                throw new Exception($"Une erreur est survenue : {ex.Message}",ex);
            }
        }

        public async Task<ICollection<World>> FetchAllByIdUserAsync(Guid id)
        {
            var worlds= await _context.Worlds
                .Include(w => w.Owner)
                .Where(w => w.Owner.Id == id)
                .ToListAsync();
            await _mediaRepository.LoadLinkedMediaAsync(worlds, "World", (w, file) => w.Cover = file);
            return worlds;
        }

        public async Task<ICollection<World>> FetchAllSharedByIdUserAsync(Guid userId)
        {
            var worlds = await _context.Worlds
                .Include(w => w.Owner)
                .Include(w => w.Campaigns)
                    .ThenInclude(c => c.CampaignUserRoles)
                .Where(w =>
                    w.Owner.Id != userId &&
                    w.Campaigns.Any(c => c.CampaignUserRoles != null && c.CampaignUserRoles.Any(r => r.UserId == userId))
                )
                .ToListAsync();
            await _mediaRepository.LoadLinkedMediaAsync(worlds, "World", (w, file) => w.Cover = file);
            return worlds;
        }
        public async Task UpdateWorldAsync(World world)
        {
            if (world == null)
                throw new ArgumentNullException(nameof(world), "L'objet World ne peut pas être nul.");

            var existingWorld = await this.FetchWorldByIdAsync(world.Id);

            if (existingWorld == null)
                throw new AppException("L'univers spécifié est introuvable.", 404);

            existingWorld.Name = world.Name;
            existingWorld.Description = world.Description;
            existingWorld.UpdatedAt = DateTime.UtcNow;

            _context.Worlds.Update(existingWorld);
            await _context.SaveChangesAsync();
        }
        public async Task DeleteWorldAsync(Guid id)
        {
            if (id == null)
            {
                throw new ArgumentNullException(nameof(id), "L'id ne peut pas être nul.");
            }

            var existingWorld = await this.FetchWorldByIdAsync(id);

            if (existingWorld == null)
                throw new AppException("L'univers spécifié est introuvable.", 404);


            _context.Worlds.Remove(existingWorld);
            await _context.SaveChangesAsync();
        }
        public async Task<ICollection<User>> FetchWorldPlayerAsync(Guid idWorld)
        {
            return await _context.CampaignRoles
                .Where(r => r.Campaign.WorldId == idWorld)
                .Include(r => r.User)
                .Select(r => r.User)
                .Distinct()
                .ToListAsync();
        }

        public async Task<bool> IsWorldAccessibleAsync(Guid worldId, Guid userId)
        {
            return await _context.Worlds
                .AnyAsync(w => w.Id == worldId && (
                    w.Owner.Id == userId ||
                    w.Campaigns.Any(c => c.CampaignUserRoles.Any(r => r.UserId == userId))
                ));
        }


    }
}
