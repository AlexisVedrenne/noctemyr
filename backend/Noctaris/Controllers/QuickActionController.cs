using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.QuickAction;
using Noctaris.Exceptions;
using Noctaris.Services.QuickAction;
using System.Security.Claims;

/// <summary>The caller's shortcuts for a character in a campaign (`?campaignId=` = campaign of the action, absent = origin).</summary>
[ApiController]
[Route("api/character/{characterId}/quick-actions")]
[Authorize]
public class QuickActionController : ControllerBase
{
    private readonly IQuickActionService _quickActions;

    public QuickActionController(IQuickActionService quickActions)
    {
        _quickActions = quickActions;
    }

    private Guid UserId
    {
        get
        {
            var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(claim)) throw new AppException("Token invalide.", 401);
            return Guid.Parse(claim);
        }
    }

    private string ClientId => Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;

    [HttpGet]
    public async Task<IActionResult> Get([FromRoute] Guid characterId, [FromQuery] Guid? campaignId)
        => Ok(await _quickActions.FetchAsync(characterId, UserId, campaignId));

    /// <summary>Replaces the whole list: its order is the order of the bar.</summary>
    [HttpPut]
    public async Task<IActionResult> Save([FromRoute] Guid characterId, [FromQuery] Guid? campaignId, [FromBody] List<QuickActionDto> list)
        => Ok(await _quickActions.SaveAsync(characterId, UserId, campaignId, list, ClientId));
}
