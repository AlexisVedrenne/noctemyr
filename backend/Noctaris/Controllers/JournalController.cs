using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.World;
using Noctaris.Exceptions;
using Noctaris.Repositories.CampaignRepo;
using Noctaris.Services.Journal;
using System.Security.Claims;

[ApiController]
[Route("api/journal")]
public class JournalController : ControllerBase
{
    private readonly IJournalService _journalService;
    private readonly ICampaignRepository _campaignRepo;

    public JournalController(IJournalService journalService, ICampaignRepository campaignRepo)
    {
        _journalService = journalService;
        _campaignRepo = campaignRepo;
    }

    [HttpGet("campaign/{campaignId}")]
    [Authorize]
    public async Task<IActionResult> GetByCampaign([FromRoute] Guid campaignId)
    {
        try
        {
            var userId = GetUserId();
            var role = await _campaignRepo.GetUserRoleAsync(campaignId, userId);
            var isMJ = role != null && role.Name == CampaignRole.GameMaster;
            var entries = await _journalService.FetchByCampaignAsync(campaignId, isMJ);
            return Ok(entries);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPost]
    [Authorize]
    public async Task<IActionResult> Create([FromBody] CreateJournalEntryDto dto)
    {
        try
        {
            var userId = GetUserId();
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault();
            var result = await _journalService.CreateAsync(dto, userId, originClientId);
            return Ok(new { dto = result, message = "Entrée créée." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPut]
    [Authorize]
    public async Task<IActionResult> Update([FromBody] UpdateJournalEntryDto dto)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault();
            var result = await _journalService.UpdateAsync(dto, originClientId);
            return Ok(new { dto = result, message = "Entrée mise à jour." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpDelete("{id}")]
    [Authorize]
    public async Task<IActionResult> Delete([FromRoute] Guid id)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault();
            await _journalService.DeleteAsync(id, originClientId);
            return Ok(new { message = "Entrée supprimée." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    private Guid GetUserId()
    {
        var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(claim)) throw new AppException("Token invalide.", 401);
        return Guid.Parse(claim);
    }
}
