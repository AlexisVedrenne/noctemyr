using Noctaris.Services.Demo;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.World;
using Noctaris.Exceptions;
using Noctaris.Services.CampaignInvite;
using Noctaris.Services.CampaignService;
using System.Security.Claims;
using System.Linq;

[ApiController]
[Route("api/campaign")]
public class CampaignController : ControllerBase
{
    private readonly ICampaignService _campaignService;
    private readonly ICampaignInvitationService _invitationService;
    public CampaignController(ICampaignService campaignService, ICampaignInvitationService invitationService)
    {
        _campaignService = campaignService;
        _invitationService = invitationService;
    }

    [HttpGet("all")]
    [Authorize]
    public async Task<IActionResult> GetAllCampaign()
    {
        var userId = GetUserId();
        var result = await _campaignService.FetchAllByIdUser(userId);
        return Ok(result);
    }

    [HttpGet("{id}")]
    [Authorize]
    public async Task<IActionResult> GetCampaign([FromRoute] Guid id)
    {
        var userId = GetUserId();
        var result = await _campaignService.FetchCampaignById(id, userId);
        return Ok(result);
    }

    [HttpGet("{id}/my-role")]
    [Authorize]
    public async Task<IActionResult> GetMyRole([FromRoute] Guid id)
    {
        var userId = GetUserId();
        var role = await _campaignService.GetMyRole(id, userId);
        return Ok(new { role });
    }

    [HttpPost]
    [Authorize]
    public async Task<IActionResult> CreateCampaign([FromBody] CampaignDto campaignDto)
    {
        var userId = GetUserId();
        // Starting names of a system with settings (generic) follow the GM's page language.
        var id = await _campaignService.CreateCampaign(campaignDto, userId, Noctaris.Localization.MessageTranslator.WantsEnglish(Request));
        return Ok(new { id, message = "Campagne créée." });
    }

    [HttpPut]
    [Authorize]
    public async Task<IActionResult> UpdateCampaign([FromBody] CampaignDto campaignDto)
    {
        var userId = GetUserId();
        await _campaignService.UpdateCampaign(campaignDto, userId);
        return Ok(new { message = "Campagne mise à jour." });
    }

    [HttpDelete("{id}")]
    [Authorize]
    public async Task<IActionResult> DeleteCampaign([FromRoute] Guid id)
    {
        var userId = GetUserId();
        await _campaignService.DeleteCampaign(id, userId);
        return Ok(new { message = "Campagne supprimée." });
    }

    [HttpPost("player")]
    [NotInDemo]
    [Authorize]
    public async Task<IActionResult> AddPlayerCampaign([FromBody] AddPlayerDto dto)
    {
        var userId = GetUserId();
        if (!string.IsNullOrWhiteSpace(dto.Pseudo))
            await _campaignService.AddPlayerByPseudo(dto.IdCampaign, dto.Pseudo, userId, dto.Role);
        else
            await _campaignService.AddPlayer(dto.IdCampaign, dto.IdPlayer, userId, dto.Role);
        return Ok(new { message = "Joueur ajouté." });
    }

    [HttpDelete("player")]
    [Authorize]
    public async Task<IActionResult> RemovePlayerCampaign([FromBody] AddPlayerDto dto)
    {
        var userId = GetUserId();
        await _campaignService.RemovePlayer(dto.IdCampaign, dto.IdPlayer, userId);
        return Ok(new { message = "Joueur retiré." });
    }

    [HttpPut("player/role")]
    [Authorize]
    public async Task<IActionResult> UpdatePlayerRole([FromBody] UpdatePlayerRoleDto dto)
    {
        var userId = GetUserId();
        await _campaignService.UpdatePlayerRole(dto.IdCampaign, dto.IdPlayer, userId, dto.Role);
        return Ok(new { message = "Rôle mis à jour." });
    }

    [HttpPut("player/profile")]
    [Authorize]
    public async Task<IActionResult> UpdatePlayerProfile([FromBody] UpdatePlayerProfileDto dto)
    {
        var userId = GetUserId();
        await _campaignService.UpdatePlayerProfile(dto.IdCampaign, dto.IdPlayer, userId, dto.Color, dto.Pronouns);
        return Ok(new { message = "Profil joueur mis à jour." });
    }

    [HttpGet("player/all/{campaignId}")]
    [Authorize]
    public async Task<IActionResult> GetAllPlayersInCampaign([FromRoute] Guid campaignId)
    {
        var userId = GetUserId();
        var players = await _campaignService.FetchAllPlayerInCampaign(campaignId, userId);
        return Ok(players);
    }

    [HttpPut("{id}/settings")]
    [Authorize]
    public async Task<IActionResult> UpdateCampaignSettings([FromRoute] Guid id, [FromBody] CampaignSettingsDto dto)
    {
        var userId = GetUserId();
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _campaignService.UpdateSettings(id, dto, userId, originClientId);
        return Ok(new { message = "Paramètres mis à jour." });
    }

    [HttpPut("{id}/status")]
    [Authorize]
    public async Task<IActionResult> UpdateCampaignStatus([FromRoute] Guid id, [FromBody] UpdateCampaignStatusDto dto)
    {
        var userId = GetUserId();
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _campaignService.UpdateCampaignStatus(id, dto.Status, userId, originClientId);
        return Ok(new { message = "Statut mis à jour." });
    }

    [HttpPut("{id}/ambiance")]
    [Authorize]
    public async Task<IActionResult> UpdateCampaignAmbiance([FromRoute] Guid id, [FromBody] UpdateCampaignAmbianceDto dto)
    {
        await _campaignService.UpdateCampaignAmbiance(id, dto.AmbianceKey, GetUserId());
        return Ok(new { message = "Ambiance mise à jour." });
    }

    /// <summary>Settings of the campaign's game system (generic system); answers the cleaned settings.</summary>
    [HttpPut("{id}/system-config")]
    [Authorize]
    public async Task<IActionResult> UpdateGameSystemConfig([FromRoute] Guid id, [FromBody] System.Text.Json.JsonElement config)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        var saved = await _campaignService.UpdateGameSystemConfig(id, config.GetRawText(), GetUserId(), originClientId);
        return Content(saved, "application/json");
    }

    [HttpGet("{id}/invite")]
    [Authorize]
    public async Task<IActionResult> GetInviteLink([FromRoute] Guid id)
    {
        var token = await _invitationService.GetActiveTokenAsync(id, GetUserId());
        return Ok(new { token });
    }

    [HttpPost("{id}/invite")]
    [NotInDemo]
    [Authorize]
    public async Task<IActionResult> CreateInviteLink([FromRoute] Guid id)
    {
        var token = await _invitationService.CreateLinkAsync(id, GetUserId());
        return Ok(new { token });
    }

    /// <summary>Shown on the join page before the user confirms.</summary>
    [HttpGet("join/{token}")]
    [NotInDemo]
    [Authorize]
    public async Task<IActionResult> PreviewCampaignInvite([FromRoute] string token)
        => Ok(await _invitationService.PreviewAsync(token, GetUserId()));

    [HttpPost("join/{token}")]
    [NotInDemo]
    [Authorize]
    public async Task<IActionResult> JoinViaCampaignInvite([FromRoute] string token)
    {
        var campaignId = await _invitationService.JoinAsync(token, GetUserId());
        return Ok(new { campaignId });
    }

    private Guid GetUserId()
    {
        var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(claim))
            throw new AppException("Token invalide ou utilisateur non trouvé.");
        return Guid.Parse(claim);
    }
}
