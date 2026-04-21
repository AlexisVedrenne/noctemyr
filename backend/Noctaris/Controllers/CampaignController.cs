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
            string? userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

            if (string.IsNullOrEmpty(userIdClaim))
                return Unauthorized(new { message = "Token invalide ou utilisateur non trouvé." });

            Guid userId = Guid.Parse(userIdClaim);

            var result = await _campaignService.FetchAllByIdUser(userId);
            return Ok(result);
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue lors de la récupération d'un univers : {ex.Message}" });
        }
    }

    [HttpGet("{id}")]
    [Authorize]
    public async Task<IActionResult> GetCampaign([FromRoute] Guid id)
    {
        try
        {
            CampaignDto campaignDto = await _campaignService.FetchCampaignById(id);
            return Ok(campaignDto);
        }catch(AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }catch(Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue lors de la récupération d'une campagne : {ex.Message}" });
        }
    }

    [HttpPost]
    [Authorize(Roles = "SuperAdmin,Admin")]
    public async Task<IActionResult> CreateCampaign([FromBody] CampaignDto campaignDto)
    {
        try
        {
            string? userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

            if (string.IsNullOrEmpty(userIdClaim))
            {
                throw new AppException("Token invalide ou utilisateur non trouvé.");
            }
            Guid userId = Guid.Parse(userIdClaim);
            Guid id = await _campaignService.CreateCampaign(campaignDto, userId);
            return Ok(new { id, message = "Campagne créé." });
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue lors de la récupération d'un univers : {ex.Message}" });
        }
    }

    [HttpPut]
    [Authorize(Roles = "SuperAdmin,Admin")]
    public async Task<IActionResult> UpdateCampaign([FromBody] CampaignDto campaignDto)
    {
        try
        {
            string? userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

            if (string.IsNullOrEmpty(userIdClaim))
            {
                throw new AppException("Token invalide ou utilisateur non trouvé.");
            }
            Guid userId = Guid.Parse(userIdClaim);
            await _campaignService.UpdateCampaign(campaignDto, userId);
            return Ok(new {  message = "Univers mis à jour." });
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue lors de la récupération d'un univers : {ex.Message}" });
        }
    }
    [HttpDelete("{id}")]
    [Authorize(Roles = "SuperAdmin,Admin")]
    public async Task<IActionResult> DeleteCampaign([FromRoute] Guid id)
    {
        try
        {
            string? userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdClaim))
            {
                throw new AppException("Token invalide ou utilisateur non trouvé.");
            }
            Guid userId = Guid.Parse(userIdClaim);
            await _campaignService.DeleteCampaign(id,userId);
            return Ok(new { message = "Campagne supprimé." });
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue lors de la suppression d'une campagne : {ex.Message}" });
        }
    }
    [HttpPost("player")]
    [Authorize(Roles = "SuperAdmin,Admin")]
    public async Task<IActionResult> AddPlayerCampaign([FromBody] AddPlayerDto dto)
    {
        try
        {
            string? userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdClaim))
            {
                throw new AppException("Token invalide ou utilisateur non trouvé.");
            }
            Guid userId = Guid.Parse(userIdClaim);
            await _campaignService.AddPlayer(dto.IdCampaign,dto.IdPlayer, userId);
            return Ok(new { message = "Joueur ajouté." });
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue lors de la suppression d'une campagne : {ex.Message}" });
        }
    }
    [HttpDelete("player")]
    [Authorize(Roles = "SuperAdmin,Admin")]
    public async Task<IActionResult> RemovePlayerCampaign([FromBody] AddPlayerDto dto)
    {
        try
        {
            string? userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdClaim))
            {
                throw new AppException("Token invalide ou utilisateur non trouvé.");
            }
            Guid userId = Guid.Parse(userIdClaim);
            await _campaignService.RemovePlayer(dto.IdCampaign, dto.IdPlayer, userId);
            return Ok(new { message = "Joueur Retiré." });
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue lors de la suppression d'une campagne : {ex.Message}" });
        }
    }
    [HttpPut("{id}/status")]
    [Authorize(Roles = "SuperAdmin,Admin")]
    public async Task<IActionResult> UpdateCampaignStatus([FromRoute] Guid id, [FromBody] UpdateCampaignStatusDto dto)
    {
        try
        {
            string? userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdClaim))
                throw new AppException("Token invalide ou utilisateur non trouvé.");
            Guid userId = Guid.Parse(userIdClaim);
            string originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? "";
            await _campaignService.UpdateCampaignStatus(id, dto.Status, userId, originClientId);
            return Ok(new { message = "Statut mis à jour." });
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Erreur lors de la mise à jour du statut : {ex.Message}" });
        }
    }

    [HttpGet("player/all/{campaignId}")]
    [Authorize(Roles = "SuperAdmin,Admin")]
    public async Task<IActionResult> RemovePlayerCampaign([FromRoute] Guid campaignId)
    {
        try
        {

            var users = await _campaignService.FetchAllPlayerInCampaign(campaignId);
            return Ok(users);
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue lors de la suppression d'une campagne : {ex.Message}" });
        }
    }
}

