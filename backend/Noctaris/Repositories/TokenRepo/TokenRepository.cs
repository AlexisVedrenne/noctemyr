using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.TokenRepo
{
    public class TokenRepository : ITokenRepository
    {
        private readonly NoctarisContext _context;

        public TokenRepository(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<Token> FetchTokenByIdAsync(Guid id)
        {
            try
            {
                return await _context.Tokens
                    .Include(t => t.Stage)
                    .Include(t => t.Character)
                        .ThenInclude(c => c.Type)
                    .Include(t => t.Character)
                        .ThenInclude(c => c.Owner)
                    .Include(t => t.Conditions)
                        .ThenInclude(tc => tc.ConditionDefinition)
                    .SingleOrDefaultAsync(t => t.Id == id);
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer le token");
            }
        }
        public async Task<Token> CreateTokenAsync(Token token)
        {
            try
            {
                if (token == null)
                {
                    throw new ArgumentNullException(nameof(token));
                }
                _context.Tokens.Add(token);
                await _context.SaveChangesAsync();
                var createdToken = await this.FetchTokenByIdAsync(token.Id);
                return createdToken;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de créer le token");
            }
        }
        public async Task UpdateTokenAsync(Token token)
        {
            try
            {
                if (token == null)
                {
                    throw new ArgumentNullException(nameof(token));
                }
                _context.Tokens.Update(token);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de mettre à jour le token");
            }
        }
        public async Task DeleteTokenAsync(Token token)
        {
            try
            {
                if (token == null)
                {
                    throw new ArgumentNullException(nameof(token));
                }
                _context.Tokens.Remove(token);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de supprimer le token");
            }
        }

        public async Task<ICollection<Token>> FetchAllTokenInStageAsync(Guid stageId)
        {
            try
            {
                if (stageId == null)
                {
                    throw new ArgumentNullException(nameof(stageId));
                }
                var tokens = await _context.Tokens
                        .Include(t => t.Character)
                            .ThenInclude(c => c.Owner)
                        .Include(t => t.Character)
                            .ThenInclude(c => c.Type)
                        .Include(t => t.Conditions)
                            .ThenInclude(tc => tc.ConditionDefinition)
                        .Where(t => t.StageId == stageId).ToListAsync();
                return tokens;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer les tokens de la carte.");
            }
        }
        public async Task<ICollection<Token>> FetchAllTokenByCharacterIdAsync(Guid characterId)
        {
            try
            {
                if (characterId == null)
                {
                    throw new ArgumentNullException(nameof(characterId));
                }
                var tokens = await _context.Tokens
                        .Include(t=>t.Character)
                        .Where(t => t.Character.Id== characterId).ToListAsync();
                return tokens;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer les tokens du personnage.");
            }
        }

        public async Task<Guid?> FindPlayerTokenStageAsync(Guid campaignId, Guid userId)
        {
            return await _context.Tokens
                .Where(t => t.Character.Owner != null &&
                            t.Character.Owner.Id == userId &&
                            t.Stage.Map.Campaign.Id == campaignId)
                .Select(t => (Guid?)t.StageId)
                .FirstOrDefaultAsync();
        }
    }
}
