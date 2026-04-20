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
            try
            {
                return await _context.CharacterTypes.SingleOrDefaultAsync(c => c.Id == id);
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la récupérationd d'un type", ex);
            }

        }
        public async Task<CharacterType?> FetchCharacterTypeByNameAsync(string name)
        {
            try
            {
                return await _context.CharacterTypes.SingleOrDefaultAsync(c => c.Name == name);
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la récupérationd d'un monde", ex);
            }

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
            try
            {
                return await _context.CharacterTypes.ToListAsync();
            }
            catch (Exception ex)
            {
                throw new Exception($"Une erreur est survenue : {ex.Message}", ex);
            }
        }

        public async Task UpdateCharacterTypeAsync(CharacterType characterType)
        {
            try
            {
                if (characterType == null)
                    throw new ArgumentNullException(nameof(characterType), "L'objet CharacterType ne peut pas être nul.");

                var existingCharacterType = await this.FetchCharacterTypeByIdAsync(characterType.Id);

                if (existingCharacterType == null)
                    throw new Exception("L'univers spécifié est introuvable.");

                existingCharacterType.Name = characterType.Name;
                existingCharacterType.UpdatedAt = DateTime.UtcNow;

                _context.CharacterTypes.Update(existingCharacterType);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors de la mise à jour de l'univers : {ex.Message}", ex);
            }
        }
        public async Task DeleteCharacterTypeAsync(Guid id)
        {
            try
            {
                if (id == null)
                {
                    throw new ArgumentNullException(nameof(id), "L'id ne peut pas être nul.");
                }

                var existingCharacterType = await this.FetchCharacterTypeByIdAsync(id);

                if (existingCharacterType == null)
                    throw new Exception("Type de personnage spécifié est introuvable.");


                _context.CharacterTypes.Remove(existingCharacterType);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors de la mise à jour du type d personnage : {ex.Message}", ex);
            }
        }

    }
}
