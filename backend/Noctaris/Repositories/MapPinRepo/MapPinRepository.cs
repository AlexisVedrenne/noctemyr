using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.MapPinRepo
{
    public class MapPinRepository : IMapPinRepository
    {
        private readonly NoctarisContext _context;

        public MapPinRepository(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<MapPin?> FetchByIdAsync(Guid id)
        {
            return await _context.MapPins
                .Include(p => p.Author)
                .Include(p => p.MediaFile)
                .SingleOrDefaultAsync(p => p.Id == id);
        }

        public async Task<ICollection<MapPin>> FetchAllByStageAsync(Guid stageId)
        {
            return await _context.MapPins
                .Include(p => p.Author)
                .Include(p => p.MediaFile)
                .Include(p => p.PickedUpByCharacter)
                .Where(p => p.MapStageId == stageId)
                .OrderBy(p => p.CreatedAt)
                .ToListAsync();
        }

        public async Task<ICollection<MapPin>> FetchAllByCampaignAsync(Guid campaignId)
        {
            return await _context.MapPins
                .Include(p => p.Author)
                .Include(p => p.MediaFile)
                .Include(p => p.PickedUpByCharacter)
                .Where(p => p.MapStage.Map.Campaign.Id == campaignId)
                .OrderBy(p => p.CreatedAt)
                .ToListAsync();
        }

        public async Task<MapPin> CreateAsync(MapPin pin)
        {
            _context.MapPins.Add(pin);
            await _context.SaveChangesAsync();
            return await FetchByIdAsync(pin.Id) ?? pin;
        }

        public async Task UpdateAsync(MapPin pin)
        {
            _context.MapPins.Update(pin);
            await _context.SaveChangesAsync();
        }

        public async Task DeleteAsync(MapPin pin)
        {
            _context.MapPins.Remove(pin);
            await _context.SaveChangesAsync();
        }

        public async Task<MapPinTriggerLog?> GetTriggerLogAsync(Guid pinId, Guid userId)
        {
            return await _context.MapPinTriggerLogs
                .SingleOrDefaultAsync(l => l.MapPinId == pinId && l.UserId == userId);
        }

        public async Task UpsertTriggerLogAsync(MapPinTriggerLog log)
        {
            var existing = await _context.MapPinTriggerLogs
                .SingleOrDefaultAsync(l => l.MapPinId == log.MapPinId && l.UserId == log.UserId);

            if (existing == null)
            {
                _context.MapPinTriggerLogs.Add(log);
            }
            else
            {
                existing.TriggerCount++;
                existing.LastTriggeredAt = DateTime.UtcNow;
                _context.MapPinTriggerLogs.Update(existing);
            }

            await _context.SaveChangesAsync();
        }
    }
}
