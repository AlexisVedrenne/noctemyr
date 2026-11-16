using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.World;
using Noctaris.Exceptions;
using Noctaris.Services.Journal;
using System.Security.Claims;

[ApiController]
[Route("api/journal")]
public class JournalController : ControllerBase
{
    private readonly IJournalService _journalService;
    public JournalController(IJournalService journalService)
    {
        _journalService = journalService;
    }

    [HttpGet("campaign/{campaignId}")]
    [Authorize]
    public async Task<IActionResult> GetByCampaign([FromRoute] Guid campaignId)
    {
        var userId = GetUserId();
        var entries = await _journalService.FetchByCampaignAsync(campaignId, userId);
        return Ok(entries);
    }

    [HttpPost]
    [Authorize]
    public async Task<IActionResult> Create([FromBody] CreateJournalEntryDto dto)
    {
        var userId = GetUserId();
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        var result = await _journalService.CreateAsync(dto, userId, originClientId);
        return Ok(new { dto = result, message = "Entrée créée." });
    }

    [HttpPut]
    [Authorize]
    public async Task<IActionResult> Update([FromBody] UpdateJournalEntryDto dto)
    {
        var userId = GetUserId();
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        var result = await _journalService.UpdateAsync(dto, userId, originClientId);
        return Ok(new { dto = result, message = "Entrée mise à jour." });
    }

    [HttpDelete("{id}")]
    [Authorize]
    public async Task<IActionResult> Delete([FromRoute] Guid id)
    {
        var userId = GetUserId();
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _journalService.DeleteAsync(id, userId, originClientId);
        return Ok(new { message = "Entrée supprimée." });
    }

    private Guid GetUserId()
    {
        var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(claim)) throw new AppException("Token invalide.", 401);
        return Guid.Parse(claim);
    }
}
