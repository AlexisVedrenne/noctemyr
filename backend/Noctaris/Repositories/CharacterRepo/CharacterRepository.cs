using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;
using Noctaris.Exceptions;

namespace Noctaris.Repositories.CharacterRepo
{
    public class CharacterRepository : ICharacterRepository
    {
        private readonly NoctarisContext _context;

        public CharacterRepository(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<bool> ExistsInCampaignAsync(Guid characterId, Guid campaignId)
        {
            return await _context.Characters.AnyAsync(c => c.Id == characterId && c.Campaign.Id == campaignId);
        }

        public async Task<bool> AllInCampaignAsync(IEnumerable<Guid> characterIds, Guid campaignId)
        {
            var idSet = characterIds.ToHashSet();
            if (idSet.Count == 0) return true;
            var found = await _context.Characters.CountAsync(c => idSet.Contains(c.Id) && c.Campaign.Id == campaignId);
            return found == idSet.Count;
        }

        public async Task<Dictionary<Guid, Character>> FetchByIdsAsync(IEnumerable<Guid> ids)
        {
            var idSet = ids.ToHashSet();
            return await _context.Characters
                .Where(c => idSet.Contains(c.Id))
                .ToDictionaryAsync(c => c.Id);
        }

        public async Task<Character?> FetchCharacterByIdAsync(Guid id)
        {
            return await _context.Characters.Include(c=>c.Owner)
                                          .Include(c=>c.Campaign)
                                        .SingleOrDefaultAsync(c => c.Id == id);

        }

        public async Task<Character> CreateCharacterAsync(Character character)
        {
            try
            {
                if (character == null)
                    throw new ArgumentNullException(nameof(character), "L'objet Character ne peut pas être nul.");

                _context.Characters.Add(character);
                await _context.SaveChangesAsync();
                var characterCreated = await this.FetchCharacterByIdAsync(character.Id);
                return characterCreated;
            }
            catch (Exception ex)
            {
                // Erreur inattendue
                throw new Exception($"Une erreur est survenue : {ex.Message}",ex);
            }
        }

        public async Task<ICollection<Character>> FetchAllByIdUserAsync(Guid id)
        {
            return await _context.Characters
                .Where(c => c.Owner != null && c.Owner.Id == id)
                .Include(c => c.Campaign).ThenInclude(ca => ca.World)
                .Include(c => c.Type)
                .ToListAsync();
        }
        public async Task UpdateCharacterAsync(Character character)
        {
            if (character == null)
                throw new ArgumentNullException(nameof(character), "L'objet Character ne peut pas être nul.");

            character.UpdatedAt = DateTime.UtcNow;

            _context.Characters.Update(character);
            await _context.SaveChangesAsync();
        }

        public async Task DeleteCharacterAsync(Guid id)
        {
            if (id == null)
            {
                throw new ArgumentNullException(nameof(id), "L'id ne peut pas être nul.");
            }

            var existingCharacter = await this.FetchCharacterByIdAsync(id);

            if (existingCharacter == null)
                throw new AppException("L'univers spécifié est introuvable.", 404);


            _context.Characters.Remove(existingCharacter);
            await _context.SaveChangesAsync();
        }
        public async Task<ICollection<Character>> FetchAllByCampaignIdAsync(Guid campaignId)
        {
            return await _context.Characters
                .Include(c => c.Owner)
                .Include(c=>c.Type)
                .Where(c => c.Campaign.Id == campaignId)
                .ToListAsync();
        }

        public async Task<ICollection<Character>> FetchLoreByWorldAsync(Guid worldId)
        {
            return await _context.Characters
                .Include(c => c.Owner)
                .Include(c => c.Type)
                .Include(c => c.Campaign)
                .Where(c => c.IsLore && c.Campaign.WorldId == worldId)
                .OrderBy(c => c.Name)
                .ToListAsync();
        }

        public async Task<ICollection<CharacterFolder>> FetchFoldersByCampaignAsync(Guid campaignId)
        {
            return await _context.CharacterFolders
                .Where(f => f.CampaignId == campaignId)
                .OrderBy(f => f.Name)
                .ToListAsync();
        }

        public async Task<CharacterFolder?> FetchFolderByIdAsync(Guid id)
        {
            return await _context.CharacterFolders.SingleOrDefaultAsync(f => f.Id == id);
        }

        public async Task<CharacterFolder> CreateFolderAsync(CharacterFolder folder)
        {
            _context.CharacterFolders.Add(folder);
            await _context.SaveChangesAsync();
            return folder;
        }

        public async Task UpdateFolderAsync(CharacterFolder folder)
        {
            folder.UpdatedAt = DateTime.UtcNow;
            _context.CharacterFolders.Update(folder);
            await _context.SaveChangesAsync();
        }

        public async Task DeleteFolderAsync(CharacterFolder folder)
        {
            _context.CharacterFolders.Remove(folder);
            await _context.SaveChangesAsync();
        }

        public async Task<ICollection<Character>> FetchAllByWorldAsync(Guid worldId)
        {
            return await _context.Characters
                .Include(c => c.Owner)
                .Include(c => c.Type)
                .Include(c => c.Campaign)
                .Where(c => c.Campaign.WorldId == worldId)
                .OrderBy(c => c.Name)
                .ToListAsync();
        }
    }
}
