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

        /// <summary>
        /// The characters of a campaign: those it created (origin) and those of other campaigns of the
        /// world added to it (CampaignCharacter). The single definition, every query goes through it.
        /// </summary>
        private IQueryable<Character> InCampaign(Guid campaignId)
            => _context.Characters.Where(c => c.Campaign.Id == campaignId
                || c.CampaignLinks!.Any(l => l.CampaignId == campaignId));

        public async Task<bool> ExistsInCampaignAsync(Guid characterId, Guid campaignId)
        {
            return await InCampaign(campaignId).AnyAsync(c => c.Id == characterId);
        }

        public async Task<bool> AllInCampaignAsync(IEnumerable<Guid> characterIds, Guid campaignId)
        {
            var idSet = characterIds.ToHashSet();
            if (idSet.Count == 0) return true;
            var found = await InCampaign(campaignId).CountAsync(c => idSet.Contains(c.Id));
            return found == idSet.Count;
        }

        public async Task<Dictionary<Guid, CampaignCharacter>> FetchLinksByCampaignAsync(Guid campaignId)
        {
            return await _context.CampaignCharacters
                .Where(l => l.CampaignId == campaignId)
                .ToDictionaryAsync(l => l.CharacterId);
        }

        public async Task<CampaignCharacter?> FetchLinkAsync(Guid characterId, Guid campaignId)
        {
            return await _context.CampaignCharacters
                .SingleOrDefaultAsync(l => l.CharacterId == characterId && l.CampaignId == campaignId);
        }

        public async Task UpdateLinkAsync(CampaignCharacter link)
        {
            _context.CampaignCharacters.Update(link);
            await _context.SaveChangesAsync();
        }

        public async Task CreateLinkAsync(CampaignCharacter link)
        {
            _context.CampaignCharacters.Add(link);
            await _context.SaveChangesAsync();
        }

        public async Task DeleteLinkAsync(CampaignCharacter link)
        {
            _context.CampaignCharacters.Remove(link);
            await _context.SaveChangesAsync();
        }

        public async Task<Dictionary<Guid, List<(Guid Id, string Name, bool IsOrigin)>>> FetchCampaignsOfAsync(IEnumerable<Guid> characterIds)
        {
            var ids = characterIds.ToHashSet();
            var origins = await _context.Characters
                .Where(c => ids.Contains(c.Id))
                .Select(c => new { c.Id, CampaignId = c.Campaign.Id, c.Campaign.Name })
                .ToListAsync();
            var links = await _context.CampaignCharacters
                .Where(l => ids.Contains(l.CharacterId))
                .OrderBy(l => l.AddedAt)
                .Select(l => new { l.CharacterId, l.CampaignId, l.Campaign.Name })
                .ToListAsync();
            return origins.ToDictionary(
                o => o.Id,
                o => links.Where(l => l.CharacterId == o.Id)
                    .Select(l => (l.CampaignId, l.Name ?? string.Empty, false))
                    .Prepend((o.CampaignId, o.Name ?? string.Empty, true))
                    .ToList());
        }

        public async Task<List<Character>> FetchSharedOriginCharactersAsync(Guid campaignId)
        {
            return await _context.Characters
                .Include(c => c.Campaign)
                .Where(c => c.Campaign.Id == campaignId && c.CampaignLinks!.Any())
                .ToListAsync();
        }

        public async Task RehomeAsync(Character character, CampaignCharacter newOrigin)
        {
            if (!newOrigin.IsSynced)
            {
                // No campaign shares the reference version: the copy becomes it.
                CharacterSplitFields.Copy(newOrigin, character);
                var reference = await _context.InventoryItems
                    .Where(i => i.CharacterId == character.Id && i.TokenId == null && i.CampaignCharacterId == null)
                    .ToListAsync();
                _context.InventoryItems.RemoveRange(reference);
                var copy = await _context.InventoryItems
                    .Where(i => i.CampaignCharacterId == newOrigin.Id)
                    .ToListAsync();
                foreach (var item in copy) item.CampaignCharacterId = null;
            }
            character.Campaign = await _context.Campaigns.SingleAsync(c => c.Id == newOrigin.CampaignId);
            character.FolderId = newOrigin.FolderId;
            character.UpdatedAt = DateTime.UtcNow;
            _context.CampaignCharacters.Remove(newOrigin);
            await _context.SaveChangesAsync();
        }

        public async Task<List<CampaignCharacter>> FetchLinksByCharacterAsync(Guid characterId)
        {
            return await _context.CampaignCharacters
                .Where(l => l.CharacterId == characterId)
                .OrderBy(l => l.AddedAt)
                .ToListAsync();
        }

        public async Task<Dictionary<Guid, CampaignCharacter>> FetchUnsyncedLinksAsync(Guid campaignId, IEnumerable<Guid> characterIds)
        {
            var ids = characterIds.ToHashSet();
            return await _context.CampaignCharacters
                .Where(l => l.CampaignId == campaignId && !l.IsSynced && ids.Contains(l.CharacterId))
                .ToDictionaryAsync(l => l.CharacterId);
        }

        public async Task<List<Guid>> FetchCampaignIdsAsync(Guid characterId)
        {
            var origin = await _context.Characters
                .Where(c => c.Id == characterId)
                .Select(c => (Guid?)c.Campaign.Id)
                .SingleOrDefaultAsync();
            if (origin == null) return new List<Guid>();
            var others = await _context.CampaignCharacters
                .Where(l => l.CharacterId == characterId)
                .OrderBy(l => l.AddedAt)
                .Select(l => l.CampaignId)
                .ToListAsync();
            return others.Prepend(origin.Value).ToList();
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
            // Type included: a DTO built from it (sync switch, lookup) must not lose the character's type.
            return await _context.Characters.Include(c=>c.Owner)
                                          .Include(c=>c.Campaign)
                                          .Include(c=>c.Type)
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
            return await InCampaign(campaignId)
                .Include(c => c.Owner)
                .Include(c=>c.Type)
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
