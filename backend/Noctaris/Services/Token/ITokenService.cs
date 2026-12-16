using Noctaris.DTOs.Map;

namespace Noctaris.Services.TokenService
{
    public interface ITokenService
    {
        Task CreateToken(TokenDto tokenDto, Guid characterId, Guid stageId,string originClientId);
        Task UpdateToken(TokenDto tokenDto, string originClientId);
        Task DeleteToken(Guid id, string originClientId, Guid userId);
        Task SetBossAsync(Guid id, bool isBoss, string originClientId);
        Task<ICollection<TokenDto>> FetchAllTokenInStage(Guid stageId);
        Task<ICollection<TokenDto>> FetchAllTokenByCharacterId(Guid characterId, Guid campaignId);
        Task<Guid?> FindPlayerTokenStageAsync(Guid campaignId, Guid userId);
    }
}
