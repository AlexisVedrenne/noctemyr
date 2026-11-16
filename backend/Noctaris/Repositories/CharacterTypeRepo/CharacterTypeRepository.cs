using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;
using Noctaris.Exceptions;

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
        public async Task<CharacterType?> FetchCharacterTypeByNameAsync(string name)
        {
            return await _context.CharacterTypes.SingleOrDefaultAsync(c => c.Name == name);

        }

        public async Task<Guid> CreateCharacterTypeAsync(CharacterType characterType)
        {
            try
            {
                if (characterType == null)
                    throw new ArgumentNullException(nameof(characterType), "L'objet CharacterType ne peut pas être nul.");

                _context.CharacterTypes.Add(characterType);
                await _context.SaveChangesAsync();

                return characterType.Id;
            }
            catch (Exception ex)
            {
                // Erreur inattendue
                throw new Exception($"Une erreur est survenue : {ex.Message}", ex);
            }
        }

        public async Task<ICollection<CharacterType>> FetchAllAsync()
        {
            return await _context.CharacterTypes.ToListAsync();
        }

        public async Task UpdateCharacterTypeAsync(CharacterType characterType)
        {
            if (characterType == null)
                throw new ArgumentNullException(nameof(characterType), "L'objet CharacterType ne peut pas être nul.");

            var existingCharacterType = await this.FetchCharacterTypeByIdAsync(characterType.Id);

            if (existingCharacterType == null)
                throw new AppException("L'univers spécifié est introuvable.", 404);

            existingCharacterType.Name = characterType.Name;
            existingCharacterType.UpdatedAt = DateTime.UtcNow;

            _context.CharacterTypes.Update(existingCharacterType);
            await _context.SaveChangesAsync();
        }
        public async Task DeleteCharacterTypeAsync(Guid id)
        {
            if (id == null)
            {
                throw new ArgumentNullException(nameof(id), "L'id ne peut pas être nul.");
            }

            var existingCharacterType = await this.FetchCharacterTypeByIdAsync(id);

            if (existingCharacterType == null)
                throw new AppException("Type de personnage spécifié est introuvable.", 404);


            _context.CharacterTypes.Remove(existingCharacterType);
            await _context.SaveChangesAsync();
        }

    }
}
