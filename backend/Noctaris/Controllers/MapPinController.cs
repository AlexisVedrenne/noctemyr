using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.MapPin;
using Noctaris.Exceptions;
using Noctaris.Services.MapPinService;
using System.Security.Claims;

[ApiController]
[Route("api/mappin")]
public class MapPinController : ControllerBase
{
    private readonly IMapPinService _service;

    public MapPinController(IMapPinService service)
    {
        _service = service;
    }

    [HttpGet("stage/{stageId}")]
    [Authorize]
    public async Task<IActionResult> GetAllByStage([FromRoute] Guid stageId)
    {
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var result = await _service.FetchAllByStage(stageId, userId);
        return Ok(result);
    }

    /// <summary>Toutes les épingles de la campagne, toutes cartes et tous niveaux (MJ : panneau Épingles).</summary>
    [HttpGet("campaign/{campaignId}")]
    [Authorize]
    public async Task<IActionResult> GetAllByCampaign([FromRoute] Guid campaignId)
    {
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        return Ok(await _service.FetchAllByCampaign(campaignId, userId));
    }

    [HttpPost]
    [Authorize]
    public async Task<IActionResult> Create([FromBody] CreateMapPinDto dto)
    {
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        var result = await _service.Create(dto, userId, originClientId);
        return Ok(result);
    }

    [HttpPut("{id}")]
    [Authorize]
    public async Task<IActionResult> Update([FromRoute] Guid id, [FromBody] UpdateMapPinDto dto)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        var result = await _service.Update(id, dto, userId, originClientId);
        return Ok(result);
    }

    [HttpDelete("{id}")]
    [Authorize]
    public async Task<IActionResult> Delete([FromRoute] Guid id)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        await _service.Delete(id, userId, originClientId);
        return Ok(new { message = "Épingle supprimée." });
    }

    [HttpPut("{id}/visibility")]
    [Authorize]
    public async Task<IActionResult> SetVisibility([FromRoute] Guid id, [FromBody] SetVisibilityDto dto)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        await _service.SetVisibility(id, dto.IsVisible, userId, originClientId);
        return Ok(new { message = "Visibilité mise à jour." });
    }

    /// <summary>Épingles cachées que le joueur vient de trouver (jeton déplacé ou clic) : jamais envoyées avant.</summary>
    [HttpPost("stage/{stageId}/reveal")]
    [Authorize]
    public async Task<IActionResult> Reveal([FromRoute] Guid stageId, [FromBody] RevealMapPinsDto dto)
    {
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        return Ok(await _service.Reveal(stageId, dto, userId));
    }

    [HttpPost("{id}/trigger")]
    [Authorize]
    public async Task<IActionResult> LogTrigger([FromRoute] Guid id)
    {
        var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
        await _service.LogTrigger(id, userId);
        return Ok(new { message = "Déclenchement enregistré." });
    }
}

public class SetVisibilityDto
{
    public bool IsVisible { get; set; }
}
