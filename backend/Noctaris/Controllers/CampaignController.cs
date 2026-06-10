using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.World;
using Noctaris.Exceptions;
using Noctaris.Services.CampaignService;
using System.Security.Claims;
using System.Linq;

[ApiController]
[Route("api/campaign")]
public class CampaignController : ControllerBase
{
    private readonly ICampaignService _campaignService;
    public CampaignController(ICampaignService campaignService)
    {
        _campaignService = campaignService;
    }

    [HttpGet("all")]
    [Authorize]
    public async Task<IActionResult> GetAllCampaign()
    {
        try
        {
            var userId = GetUserId();
            var result = await _campaignService.FetchAllByIdUser(userId);
            return Ok(result);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpGet("{id}")]
    [Authorize]
    public async Task<IActionResult> GetCampaign([FromRoute] Guid id)
    {
        try
        {
            var userId = GetUserId();
            var result = await _campaignService.FetchCampaignById(id, userId);
            return Ok(result);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpGet("{id}/my-role")]
    [Authorize]
    public async Task<IActionResult> GetMyRole([FromRoute] Guid id)
    {
        try
        {
            var userId = GetUserId();
            var role = await _campaignService.GetMyRole(id, userId);
            return Ok(new { role });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPost]
    [Authorize]
    public async Task<IActionResult> CreateCampaign([FromBody] CampaignDto campaignDto)
    {
        try
        {
            var userId = GetUserId();
            var id = await _campaignService.CreateCampaign(campaignDto, userId);
            return Ok(new { id, message = "Campagne créée." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPut]
    [Authorize]
    public async Task<IActionResult> UpdateCampaign([FromBody] CampaignDto campaignDto)
    {
        try
        {
            var userId = GetUserId();
            await _campaignService.UpdateCampaign(campaignDto, userId);
            return Ok(new { message = "Campagne mise à jour." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpDelete("{id}")]
    [Authorize]
    public async Task<IActionResult> DeleteCampaign([FromRoute] Guid id)
    {
        try
        {
            var userId = GetUserId();
            await _campaignService.DeleteCampaign(id, userId);
            return Ok(new { message = "Campagne supprimée." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPost("player")]
    [Authorize]
    public async Task<IActionResult> AddPlayerCampaign([FromBody] AddPlayerDto dto)
    {
        try
        {
            var userId = GetUserId();
            await _campaignService.AddPlayer(dto.IdCampaign, dto.IdPlayer, userId, dto.Role);
            return Ok(new { message = "Joueur ajouté." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpDelete("player")]
    [Authorize]
    public async Task<IActionResult> RemovePlayerCampaign([FromBody] AddPlayerDto dto)
    {
        try
        {
            var userId = GetUserId();
            await _campaignService.RemovePlayer(dto.IdCampaign, dto.IdPlayer, userId);
            return Ok(new { message = "Joueur retiré." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPut("player/role")]
    [Authorize]
    public async Task<IActionResult> UpdatePlayerRole([FromBody] UpdatePlayerRoleDto dto)
    {
        try
        {
            var userId = GetUserId();
            await _campaignService.UpdatePlayerRole(dto.IdCampaign, dto.IdPlayer, userId, dto.Role);
            return Ok(new { message = "Rôle mis à jour." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPut("player/profile")]
    [Authorize]
    public async Task<IActionResult> UpdatePlayerProfile([FromBody] UpdatePlayerProfileDto dto)
    {
        try
        {
            var userId = GetUserId();
            await _campaignService.UpdatePlayerProfile(dto.IdCampaign, dto.IdPlayer, userId, dto.Color, dto.Pronouns);
            return Ok(new { message = "Profil joueur mis à jour." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpGet("player/all/{campaignId}")]
    [Authorize]
    public async Task<IActionResult> GetAllPlayersInCampaign([FromRoute] Guid campaignId)
    {
        try
        {
            var userId = GetUserId();
            var players = await _campaignService.FetchAllPlayerInCampaign(campaignId, userId);
            return Ok(players);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPut("{id}/settings")]
    [Authorize]
    public async Task<IActionResult> UpdateCampaignSettings([FromRoute] Guid id, [FromBody] CampaignSettingsDto dto)
    {
        try
        {
            var userId = GetUserId();
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? "";
            await _campaignService.UpdateSettings(id, dto, userId, originClientId);
            return Ok(new { message = "Paramètres mis à jour." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPut("{id}/status")]
    [Authorize]
    public async Task<IActionResult> UpdateCampaignStatus([FromRoute] Guid id, [FromBody] UpdateCampaignStatusDto dto)
    {
        try
        {
            var userId = GetUserId();
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? "";
            await _campaignService.UpdateCampaignStatus(id, dto.Status, userId, originClientId);
            return Ok(new { message = "Statut mis à jour." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    private Guid GetUserId()
    {
        var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(claim))
            throw new AppException("Token invalide ou utilisateur non trouvé.");
        return Guid.Parse(claim);
    }
}
