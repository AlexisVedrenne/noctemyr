using Noctaris.Entities;

namespace Noctaris.Repositories.TokenRepo
{
    public interface ITokenRepository
    {
        Task<Token> CreateTokenAsync(Token token);
        Task UpdateTokenAsync(Token token);
        Task DeleteTokenAsync(Token token);
        Task<Token> FetchTokenByIdAsync(Guid id);
        /// <summary>The token with its character, only if it sits on a map of <paramref name="campaignId"/>.</summary>
        Task<Token?> FetchTokenInCampaignAsync(Guid tokenId, Guid campaignId);

        /// <summary>
        /// Saves all <paramref name="tokens"/> in one SaveChanges (all or nothing), then returns them
        /// reloaded with character (+ type) and stage, in the same order.
        /// </summary>
        Task<IList<Token>> CreateTokensAsync(IList<Token> tokens);
        Task<ICollection<Token>> FetchAllTokenInStageAsync(Guid stageId);
        // campaignId: only the tokens on that campaign's stages (a shared character has tokens in several).
        Task<ICollection<Token>> FetchAllTokenByCharacterIdAsync(Guid characterId, Guid? campaignId = null);
        Task<Guid?> FindPlayerTokenStageAsync(Guid campaignId, Guid userId);
    }
}
