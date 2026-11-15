using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.Condition;
using Noctaris.DTOs.Map;
using Noctaris.DTOs.World;
using Noctaris.Exceptions;
using Noctaris.Services.Access;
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

    public TokenController(ITokenService tokenService, IConditionService conditionService, ICampaignAccessService access)
    {
        _tokenService = tokenService;
        _conditionService = conditionService;
        _access = access;
    }

    [HttpGet("all/stage/{stageId}")]
    [Authorize]
    public async Task<IActionResult> GetAllTokenInStage([FromRoute] Guid stageId)
    {
        try
        {

            await _access.EnsureStageMemberAsync(stageId, GetUserId());
            var result = await _tokenService.FetchAllTokenInStage(stageId);
            return Ok(result);
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue : {ex.Message}" });
        }
    }
    [HttpGet("all/character/{idCharacter}")]
    [Authorize]
    public async Task<IActionResult> GetAllTokenByCharacter([FromRoute] Guid idCharacter)
    {
        try
        {
            await _access.EnsureCharacterMemberAsync(idCharacter, GetUserId());
            var result = await _tokenService.FetchAllTokenByCharacterId(idCharacter);
            return Ok(result);
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue : {ex.Message}" });
        }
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
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? null;
            var characterCampaignId = await _access.EnsureCanControlCharacterAsync(characterId, GetUserId());
            if (await _access.GetCampaignIdForStageAsync(stageId) != characterCampaignId)
                throw new AppException("Le personnage et la scène doivent appartenir à la même campagne.", 400);
            await _tokenService.CreateToken(tokenDto,characterId,stageId, originClientId);
            return Ok(new {message = "Token créé." });
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue : {ex.Message}" });
        }
    }

    [HttpPut]
    [Authorize]
    public async Task<IActionResult> UpdateToken([FromBody] TokenDto tokenDto)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? null;
            await _access.EnsureCanControlTokenAsync(tokenDto.Id, GetUserId());
            await _tokenService.UpdateToken(tokenDto, originClientId);
            return Ok(new { message = "Token mis à jour." });
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue : {ex.Message}" });
        }
    }
    [HttpDelete("{id}")]
    [Authorize]
    public async Task<IActionResult> DeleteToken([FromRoute] Guid id)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? null;
            var userId = GetUserId();
            await _access.EnsureCanControlTokenAsync(id, userId);
            await _tokenService.DeleteToken(id, originClientId, userId);
            return Ok(new { message = "Token supprimé." });
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue : {ex.Message}" });
        }
    }

    [HttpPost("{id}/conditions")]
    [Authorize]
    public async Task<IActionResult> AddCondition([FromRoute] Guid id, [FromBody] AddTokenConditionDto dto)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? null;
            await _access.EnsureCanControlTokenAsync(id, GetUserId());
            var result = await _conditionService.AddConditionToToken(id, dto, originClientId);
            return Ok(result);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpDelete("{id}/conditions/{conditionId}")]
    [Authorize]
    public async Task<IActionResult> RemoveCondition([FromRoute] Guid id, [FromRoute] Guid conditionId)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? null;
            await _access.EnsureCanControlTokenAsync(id, GetUserId());
            await _conditionService.RemoveConditionFromToken(id, conditionId, originClientId);
            return Ok(new { message = "Condition retirée." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    private Guid GetUserId()
    {
        var claim = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(claim)) throw new AppException("Token invalide.", 401);
        return Guid.Parse(claim);
    }
}

