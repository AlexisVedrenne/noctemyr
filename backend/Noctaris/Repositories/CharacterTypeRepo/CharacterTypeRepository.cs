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
        public async Task<CharacterType?> FetchByOwnerAndNameAsync(Guid ownerId, string name)
        {
            var lower = name.ToLower();
            return await _context.CharacterTypes.FirstOrDefaultAsync(c => c.OwnerId == ownerId && c.Name.ToLower() == lower);
        }

        public async Task<ICollection<CharacterType>> FetchByOwnerAsync(Guid ownerId)
        {
            return await _context.CharacterTypes.Where(c => c.OwnerId == ownerId).OrderBy(c => c.Name).ToListAsync();
        }

        public async Task<Guid> CreateCharacterTypeAsync(CharacterType characterType)
        {
            _context.CharacterTypes.Add(characterType);
            await _context.SaveChangesAsync();
            return characterType.Id;
        }

        public async Task<Dictionary<Guid, int>> GetCharacterCountsAsync(IEnumerable<Guid> typeIds)
        {
            var ids = typeIds.ToHashSet();
            return await _context.Characters
                .Where(c => c.Type != null && ids.Contains(c.Type.Id))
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

        public async Task ReplaceAndDeleteAsync(CharacterType characterType, Guid? replacementId)
        {
            if (replacementId is Guid newTypeId)
            {
                var replacement = await _context.CharacterTypes.SingleAsync(t => t.Id == newTypeId);
                var characters = await _context.Characters.Where(c => c.Type.Id == characterType.Id).ToListAsync();
                foreach (var character in characters)
                {
                    character.Type = replacement;
                    character.UpdatedAt = DateTime.UtcNow;
                }
            }
            _context.CharacterTypes.Remove(characterType);
            await _context.SaveChangesAsync();
        }

        public async Task<int> GiveOwnerlessTypesToOwnersAsync()
        {
            var oldTypes = await _context.CharacterTypes.Where(t => t.OwnerId == null).ToListAsync();
            if (oldTypes.Count == 0) return 0;

            await using var tx = await _context.Database.BeginTransactionAsync();

            // Each world owner gets every old type (or keeps theirs of that name).
            var worldOwners = await _context.Worlds.Select(w => w.Owner.Id).Distinct().ToListAsync();
            var copyOf = new Dictionary<(Guid OldTypeId, Guid OwnerId), CharacterType>();
            foreach (var ownerId in worldOwners)
            {
                var owned = await _context.CharacterTypes.Where(t => t.OwnerId == ownerId).ToListAsync();
                foreach (var old in oldTypes)
                {
                    var same = owned.FirstOrDefault(t => string.Equals(t.Name, old.Name, StringComparison.OrdinalIgnoreCase));
                    if (same == null)
                    {
                        same = new CharacterType { Id = Guid.NewGuid(), Name = old.Name, OwnerId = ownerId };
                        _context.CharacterTypes.Add(same);
                        owned.Add(same);
                    }
                    copyOf[(old.Id, ownerId)] = same;
                }
            }

            // Characters use the copy owned by the owner of their world.
            var oldIds = oldTypes.Select(t => t.Id).ToHashSet();
            var characters = await _context.Characters
                .Where(c => oldIds.Contains(c.Type.Id))
                .Select(c => new { Character = c, OldTypeId = c.Type.Id, OwnerId = c.Campaign.World.Owner.Id })
                .ToListAsync();
            foreach (var row in characters)
                row.Character.Type = copyOf[(row.OldTypeId, row.OwnerId)];

            // Accounts without any type (no world yet) start with the default ones.
            var withTypes = worldOwners.ToHashSet();
            withTypes.UnionWith(await _context.CharacterTypes.Where(t => t.OwnerId != null).Select(t => t.OwnerId!.Value).Distinct().ToListAsync());
            var users = await _context.Users.Where(u => !withTypes.Contains(u.Id)).ToListAsync();
            foreach (var user in users)
                _context.CharacterTypes.AddRange(CharacterType.DefaultsFor(user));

            await _context.SaveChangesAsync();
            _context.CharacterTypes.RemoveRange(oldTypes);
            await _context.SaveChangesAsync();
            await tx.CommitAsync();
            return oldTypes.Count;
        }
    }
}
