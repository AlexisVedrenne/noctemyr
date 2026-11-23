using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.CharacterTypeRepo
{
    public class CharacterTypeRepository : ICharacterTypeRepository
    {
        private readonly NoctarisContext _context;

        public CharacterTypeRepository(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<CharacterType?> FetchCharacterTypeByIdAsync(Guid id)
        {
            return await _context.CharacterTypes.SingleOrDefaultAsync(c => c.Id == id);
        }

        // Case-insensitive: "Humanoïde" and "humanoïde" are the same type for a user.
        public async Task<CharacterType?> FetchCharacterTypeByNameAsync(string name)
        {
            var lower = name.ToLower();
            return await _context.CharacterTypes.FirstOrDefaultAsync(c => c.Name.ToLower() == lower);
        }

        public async Task<Guid> CreateCharacterTypeAsync(CharacterType characterType)
        {
            _context.CharacterTypes.Add(characterType);
            await _context.SaveChangesAsync();
            return characterType.Id;
        }

        public async Task<ICollection<CharacterType>> FetchAllAsync()
        {
            return await _context.CharacterTypes.OrderBy(c => c.Name).ToListAsync();
        }

        public async Task<Dictionary<Guid, int>> GetCharacterCountsAsync()
        {
            return await _context.Characters
                .Where(c => c.Type != null)
                .GroupBy(c => c.Type.Id)
                .Select(g => new { g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.Key, x => x.Count);
        }

        public Task<int> CountCharactersAsync(Guid typeId) =>
            _context.Characters.CountAsync(c => c.Type.Id == typeId);

        public async Task UpdateCharacterTypeAsync(CharacterType characterType)
        {
            characterType.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();
        }

        public async Task DeleteCharacterTypeAsync(CharacterType characterType)
        {
            _context.CharacterTypes.Remove(characterType);
            await _context.SaveChangesAsync();
        }
    }
}
