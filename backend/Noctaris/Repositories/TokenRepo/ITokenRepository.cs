using Noctaris.Entities;

namespace Noctaris.Repositories.TokenRepo
{
    public interface ITokenRepository
    {
        Task<Token> CreateTokenAsync(Token token);
        Task UpdateTokenAsync(Token token);
        Task DeleteTokenAsync(Token token);
        Task<Token> FetchTokenByIdAsync(Guid id);
        Task<ICollection<Token>> FetchAllTokenInStageAsync(Guid stageId);
        Task<ICollection<Token>> FetchAllTokenByCharacterIdAsync(Guid characterId);
        Task<Guid?> FindPlayerTokenStageAsync(Guid campaignId, Guid userId);
    }
}
