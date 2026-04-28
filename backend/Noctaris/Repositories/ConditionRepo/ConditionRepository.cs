using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.ConditionRepo
{
    public class ConditionRepository : IConditionRepository
    {
        private readonly NoctarisContext _context;

        public ConditionRepository(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<ICollection<ConditionDefinition>> GetAllDefinitionsAsync()
        {
            return await _context.ConditionDefinitions
                .OrderBy(d => d.Label)
                .ToListAsync();
        }

        public async Task<ConditionDefinition?> GetDefinitionByIdAsync(Guid id)
        {
            return await _context.ConditionDefinitions.FindAsync(id);
        }

        public async Task<ConditionDefinition> CreateDefinitionAsync(ConditionDefinition definition)
        {
            _context.ConditionDefinitions.Add(definition);
            await _context.SaveChangesAsync();
            return definition;
        }

        public async Task UpdateDefinitionAsync(ConditionDefinition definition)
        {
            _context.ConditionDefinitions.Update(definition);
            await _context.SaveChangesAsync();
        }

        public async Task DeleteDefinitionAsync(ConditionDefinition definition)
        {
            _context.ConditionDefinitions.Remove(definition);
            await _context.SaveChangesAsync();
        }

        public async Task<TokenCondition?> GetTokenConditionByIdAsync(Guid id)
        {
            return await _context.TokenConditions
                .Include(tc => tc.ConditionDefinition)
                .Include(tc => tc.Token)
                .FirstOrDefaultAsync(tc => tc.Id == id);
        }

        public async Task<TokenCondition> AddConditionToTokenAsync(TokenCondition condition)
        {
            _context.TokenConditions.Add(condition);
            await _context.SaveChangesAsync();
            return await _context.TokenConditions
                .Include(tc => tc.ConditionDefinition)
                .FirstAsync(tc => tc.Id == condition.Id);
        }

        public async Task RemoveConditionFromTokenAsync(TokenCondition condition)
        {
            _context.TokenConditions.Remove(condition);
            await _context.SaveChangesAsync();
        }
    }
}
