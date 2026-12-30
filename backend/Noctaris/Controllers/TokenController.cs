using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.Condition;
using Noctaris.DTOs.Map;
using Noctaris.DTOs.World;
using Noctaris.Exceptions;
using Noctaris.Services.Access;
using Noctaris.Services.CharacterService;
using Noctaris.Services.Sight;
using Noctaris.Services.ConditionService;
using Noctaris.Services.TokenService;
using System.Security.Claims;

[ApiController]
[Route("api/token")]
public class TokenController : ControllerBase
{
    private readonly ITokenService _tokenService;
    private readonly IConditionService _conditionService;
    private readonly ICampaignAccessService _access;
    private readonly PlayersViews _playersViews;
    private readonly StageSight _sight;

    public TokenController(ITokenService tokenService, IConditionService conditionService, ICampaignAccessService access, PlayersViews playersViews, StageSight sight)
    {
        _sight = sight;
        _playersViews = playersViews;
        _tokenService = tokenService;
        _conditionService = conditionService;
        _access = access;
    }

    [HttpGet("all/stage/{stageId}")]
    [Authorize]
    public async Task<IActionResult> GetAllTokenInStage([FromRoute] Guid stageId)
    {
        var (campaignId, isGm) = await _access.EnsureStageMemberAsync(stageId, GetUserId());
        var result = await _playersViews.ForViewerAsync(campaignId, await _tokenService.FetchAllTokenInStage(stageId), isGm);
        // A player only gets the tokens in sight.
        return Ok(isGm ? result : await _sight.FilterAsync(stageId, GetUserId(), result));
    }
    [HttpGet("all/character/{idCharacter}")]
    [Authorize]
    public async Task<IActionResult> GetAllTokenByCharacter([FromRoute] Guid idCharacter, [FromQuery] Guid? campaignId)
    {
        // Only the tokens of this campaign: a shared character also has tokens in its other campaigns.
        var (contextId, isGm) = await _access.EnsureCharacterMemberAsync(idCharacter, GetUserId(), campaignId);
        var result = await _playersViews.ForViewerAsync(contextId, await _tokenService.FetchAllTokenByCharacterId(idCharacter, contextId), isGm);
        if (isGm) return Ok(result);
        var seen = new List<TokenDto>();
        foreach (var level in result.GroupBy(t => t.StageId))
            seen.AddRange(await _sight.FilterAsync(level.Key, GetUserId(), level));
        return Ok(seen);
    }

    [HttpGet("campaign/{campaignId}/my-stage")]
    [Authorize]
    public async Task<IActionResult> GetMyTokenStage([FromRoute] Guid campaignId)
    {
        var userIdStr = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!Guid.TryParse(userIdStr, out var userId)) return Unauthorized();
        var stageId = await _tokenService.FindPlayerTokenStageAsync(campaignId, userId);
        return Ok(new { stageId });
    }

    [HttpPost("{characterId}/{stageId}")]
    [Authorize]
    public async Task<IActionResult> CreateToken([FromBody] TokenDto tokenDto, [FromRoute] Guid characterId, [FromRoute] Guid stageId)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        var stageCampaignId = await _access.GetCampaignIdForStageAsync(stageId)
            ?? throw new AppException("Scène introuvable.", 404);
        await _access.EnsureCanControlCharacterAsync(characterId, GetUserId(), PlayerActionScope.Map, stageCampaignId,
            "Le personnage et la scène doivent appartenir à la même campagne.");
        await _tokenService.CreateToken(tokenDto,characterId,stageId, originClientId);
        return Ok(new { message = "Jeton créé." });
    }

    [HttpPut]
    [Authorize]
    public async Task<IActionResult> UpdateToken([FromBody] TokenDto tokenDto)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureCanControlTokenAsync(tokenDto.Id, GetUserId(), isMove: true);
        await _tokenService.UpdateToken(tokenDto, originClientId);
        return Ok(new { message = "Jeton mis à jour." });
    }
    [HttpDelete("{id}")]
    [Authorize]
    public async Task<IActionResult> DeleteToken([FromRoute] Guid id)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        var userId = GetUserId();
        // Only the GM takes a token off the map: a player could not put their character back.
        await _access.EnsureTokenGameMasterAsync(id, userId);
        await _tokenService.DeleteToken(id, originClientId, userId);
        return Ok(new { message = "Jeton supprimé." });
    }

    [HttpPost("{id}/conditions")]
    [Authorize]
    public async Task<IActionResult> AddCondition([FromRoute] Guid id, [FromBody] AddTokenConditionDto dto)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureCanControlTokenAsync(id, GetUserId());
        var result = await _conditionService.AddConditionToToken(id, dto, originClientId);
        return Ok(result);
    }

    [HttpDelete("{id}/conditions/{conditionId}")]
    [Authorize]
    public async Task<IActionResult> RemoveCondition([FromRoute] Guid id, [FromRoute] Guid conditionId)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureCanControlTokenAsync(id, GetUserId());
        await _conditionService.RemoveConditionFromToken(id, conditionId, originClientId);
        return Ok(new { message = "Condition retirée." });
    }

    private Guid GetUserId()
    {
        var claim = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(claim)) throw new AppException("Token invalide.", 401);
        return Guid.Parse(claim);
    }
}

