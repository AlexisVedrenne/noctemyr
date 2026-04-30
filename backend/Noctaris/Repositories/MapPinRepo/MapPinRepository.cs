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
            try
            {
                return await _context.MapPins
                    .Include(p => p.Author)
                    .Include(p => p.MediaFile)
                    .SingleOrDefaultAsync(p => p.Id == id);
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer l'épingle.", ex);
            }
        }

        public async Task<ICollection<MapPin>> FetchAllByStageAsync(Guid stageId)
        {
            try
            {
                return await _context.MapPins
                    .Include(p => p.Author)
                    .Include(p => p.MediaFile)
                    .Include(p => p.PickedUpByCharacter)
                    .Where(p => p.MapStageId == stageId)
                    .OrderBy(p => p.CreatedAt)
                    .ToListAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer les épingles.", ex);
            }
        }

        public async Task<MapPin> CreateAsync(MapPin pin)
        {
            try
            {
                _context.MapPins.Add(pin);
                await _context.SaveChangesAsync();
                return await FetchByIdAsync(pin.Id) ?? pin;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de créer l'épingle.", ex);
            }
        }

        public async Task UpdateAsync(MapPin pin)
        {
            try
            {
                _context.MapPins.Update(pin);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de mettre à jour l'épingle.", ex);
            }
        }

        public async Task DeleteAsync(MapPin pin)
        {
            try
            {
                _context.MapPins.Remove(pin);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de supprimer l'épingle.", ex);
            }
        }

        public async Task<MapPinTriggerLog?> GetTriggerLogAsync(Guid pinId, Guid userId)
        {
            try
            {
                return await _context.MapPinTriggerLogs
                    .SingleOrDefaultAsync(l => l.MapPinId == pinId && l.UserId == userId);
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer le log de déclenchement.", ex);
            }
        }

        public async Task UpsertTriggerLogAsync(MapPinTriggerLog log)
        {
            try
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
            catch (Exception ex)
            {
                throw new Exception("Impossible de mettre à jour le log de déclenchement.", ex);
            }
        }
    }
}
