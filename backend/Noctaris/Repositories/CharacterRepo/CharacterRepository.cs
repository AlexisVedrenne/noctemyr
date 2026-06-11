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

        public async Task<Character?> FetchCharacterByIdAsync(Guid id)
        {
            try
            {
                return await _context.Characters.Include(c=>c.Owner)
                                              .Include(c=>c.Campaign)
                                            .SingleOrDefaultAsync(c => c.Id == id);
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la récupérationd d'un monde", ex);
            }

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
            try
            {
                return await _context.Characters
                    .Where(c => c.Owner != null && c.Owner.Id == id)
                    .Include(c => c.Campaign).ThenInclude(ca => ca.World)
                    .Include(c => c.Type)
                    .ToListAsync();
            }
            catch (Exception ex)
            {
                throw new Exception($"Une erreur est survenue : {ex.Message}", ex);
            }
        }
        public async Task UpdateCharacterAsync(Character character)
        {
            try
            {
                if (character == null)
                    throw new ArgumentNullException(nameof(character), "L'objet Character ne peut pas être nul.");

                character.UpdatedAt = DateTime.UtcNow;

                _context.Characters.Update(character);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors de la mise à jour du personnage : {ex.Message}", ex);
            }
        }

        public async Task DeleteCharacterAsync(Guid id)
        {
            try
            {
                if (id == null)
                {
                    throw new ArgumentNullException(nameof(id), "L'id ne peut pas être nul.");
                }

                var existingCharacter = await this.FetchCharacterByIdAsync(id);

                if (existingCharacter == null)
                    throw new Exception("L'univers spécifié est introuvable.");


                _context.Characters.Remove(existingCharacter);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors de la mise à jour de l'univers : {ex.Message}", ex);
            }
        }
        public async Task<ICollection<Character>> FetchAllByCampaignIdAsync(Guid campaignId)
        {
            try
            {
                return await _context.Characters
                    .Include(c => c.Owner)
                    .Include(c=>c.Type)
                    .Where(c => c.Campaign.Id == campaignId)
                    .ToListAsync();
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors de la récupération des personnages liés à la campagne : {ex.Message}", ex);
            }
        }

        public async Task<ICollection<Character>> FetchLoreByWorldAsync(Guid worldId)
        {
            try
            {
                return await _context.Characters
                    .Include(c => c.Owner)
                    .Include(c => c.Type)
                    .Include(c => c.Campaign)
                    .Where(c => c.IsLore && c.Campaign.WorldId == worldId)
                    .OrderBy(c => c.Name)
                    .ToListAsync();
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors de la récupération des personnages lore : {ex.Message}", ex);
            }
        }

        public async Task<ICollection<CharacterFolder>> FetchFoldersByCampaignAsync(Guid campaignId)
        {
            try
            {
                return await _context.CharacterFolders
                    .Where(f => f.CampaignId == campaignId)
                    .OrderBy(f => f.Name)
                    .ToListAsync();
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors de la récupération des dossiers de personnages : {ex.Message}", ex);
            }
        }

        public async Task<CharacterFolder?> FetchFolderByIdAsync(Guid id)
        {
            try
            {
                return await _context.CharacterFolders.SingleOrDefaultAsync(f => f.Id == id);
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors de la récupération du dossier : {ex.Message}", ex);
            }
        }

        public async Task<CharacterFolder> CreateFolderAsync(CharacterFolder folder)
        {
            try
            {
                _context.CharacterFolders.Add(folder);
                await _context.SaveChangesAsync();
                return folder;
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors de la création du dossier : {ex.Message}", ex);
            }
        }

        public async Task UpdateFolderAsync(CharacterFolder folder)
        {
            try
            {
                folder.UpdatedAt = DateTime.UtcNow;
                _context.CharacterFolders.Update(folder);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors de la mise à jour du dossier : {ex.Message}", ex);
            }
        }

        public async Task DeleteFolderAsync(CharacterFolder folder)
        {
            try
            {
                _context.CharacterFolders.Remove(folder);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors de la suppression du dossier : {ex.Message}", ex);
            }
        }

        public async Task<ICollection<Character>> FetchAllByWorldAsync(Guid worldId)
        {
            try
            {
                return await _context.Characters
                    .Include(c => c.Owner)
                    .Include(c => c.Type)
                    .Include(c => c.Campaign)
                    .Where(c => c.Campaign.WorldId == worldId)
                    .OrderBy(c => c.Name)
                    .ToListAsync();
            }
            catch (Exception ex)
            {
                throw new Exception($"Erreur lors de la récupération des personnages du monde : {ex.Message}", ex);
            }
        }
    }
}
