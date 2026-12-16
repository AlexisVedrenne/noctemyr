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

        public async Task<Token?> FetchTokenInCampaignAsync(Guid tokenId, Guid campaignId)
        {
            return await _context.Tokens
                .Include(t => t.Character)
                    .ThenInclude(c => c.Owner)
                .SingleOrDefaultAsync(t => t.Id == tokenId && t.Stage.Map.Campaign.Id == campaignId);
        }

        public async Task<IList<Token>> CreateTokensAsync(IList<Token> tokens)
        {
            _context.Tokens.AddRange(tokens);
            await _context.SaveChangesAsync();

            var ids = tokens.Select(t => t.Id).ToList();
            var loaded = await _context.Tokens
                .Include(t => t.Character).ThenInclude(c => c.Type)
                .Include(t => t.Stage)
                .Where(t => ids.Contains(t.Id))
                .ToDictionaryAsync(t => t.Id);
            return ids.Select(id => loaded[id]).ToList();
        }

        public async Task<Token> FetchTokenByIdAsync(Guid id)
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
        public async Task<Token> CreateTokenAsync(Token token)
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
        public async Task UpdateTokenAsync(Token token)
        {
            if (token == null)
            {
                throw new ArgumentNullException(nameof(token));
            }
            _context.Tokens.Update(token);
            await _context.SaveChangesAsync();
        }
        public async Task DeleteTokenAsync(Token token)
        {
            if (token == null)
            {
                throw new ArgumentNullException(nameof(token));
            }
            _context.Tokens.Remove(token);
            await _context.SaveChangesAsync();
        }

        public async Task<ICollection<Token>> FetchAllTokenInStageAsync(Guid stageId)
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
        public async Task<ICollection<Token>> FetchAllTokenByCharacterIdAsync(Guid characterId, Guid? campaignId = null)
        {
            if (characterId == null)
            {
                throw new ArgumentNullException(nameof(characterId));
            }
            var tokens = await _context.Tokens
                    .Include(t=>t.Character)
                    .Where(t => t.Character.Id== characterId)
                    .Where(t => campaignId == null || t.Stage.Map.Campaign.Id == campaignId)
                    .ToListAsync();
            return tokens;
        }

        public async Task<Guid?> FindPlayerTokenStageAsync(Guid campaignId, Guid userId)
        {
            // The players' level, unless the player's token went elsewhere (portal, placed by the GM)
            // after the GM chose it. A token left on an old map never pulls the player back there.
            var campaign = await _context.Campaigns
                .Where(c => c.Id == campaignId)
                .Select(c => new { c.ActiveStageId, c.ActiveStageChangedAt })
                .FirstOrDefaultAsync();
            if (campaign == null) return null;

            var tokens = await _context.Tokens
                .Where(t => t.Character.Owner != null &&
                            t.Character.Owner.Id == userId &&
                            t.Stage.Map.Campaign.Id == campaignId)
                .Select(t => new { t.StageId, t.UpdatedAt })
                .ToListAsync();

            if (campaign.ActiveStageId is { } active && tokens.Any(t => t.StageId == active))
                return active;

            var latest = tokens.OrderByDescending(t => t.UpdatedAt).FirstOrDefault();
            if (latest == null) return campaign.ActiveStageId;
            if (campaign.ActiveStageId == null) return latest.StageId;
            // Unknown activation date (set before it was recorded): follow the players' level.
            if (campaign.ActiveStageChangedAt is { } changedAt && latest.UpdatedAt > changedAt)
                return latest.StageId;
            return campaign.ActiveStageId;
        }
    }
}
