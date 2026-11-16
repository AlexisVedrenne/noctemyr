using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.Exploration;
using Noctaris.Exceptions;
using Noctaris.Services.ExplorationHistoryService;
using Noctaris.Services.Access;
using Noctaris.Services.Realtime;

[ApiController]
[Route("api/exploration-history")]
[Authorize]
public class ExplorationHistoryController : ControllerBase
{
    private readonly IExplorationHistoryService _service;
    private readonly IRealtimeNotifier _realtime;
    private readonly ICampaignAccessService _access;

    public ExplorationHistoryController(IExplorationHistoryService service, IRealtimeNotifier realtime, ICampaignAccessService access)
    {
        _access = access;
        _service = service;
        _realtime = realtime;
    }

    private Guid UserId => Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id)
        ? id
        : throw new AppException("Token invalide.", 401);

    // Exploration belongs to a (character, stage) pair of the same campaign.
    // Members may read it (shared fog); only the character's owner or the GM may change it.
    private async Task EnsureExplorationAccess(Guid characterId, Guid stageId, bool write)
    {
        var (stageCampaignId, _) = await _access.EnsureStageMemberAsync(stageId, UserId);
        var characterCampaignId = write
            ? await _access.EnsureCanControlCharacterAsync(characterId, UserId, PlayerActionScope.None)
            : (await _access.EnsureCharacterMemberAsync(characterId, UserId)).CampaignId;
        if (characterCampaignId != stageCampaignId)
            throw new AppException("Le personnage et la scène doivent appartenir à la même campagne.", 400);
    }

    [HttpGet("{characterId}/{mapStageId}")]
    public async Task<IActionResult> Get([FromRoute] Guid characterId, [FromRoute] Guid mapStageId)
    {
        await EnsureExplorationAccess(characterId, mapStageId, write: false);
        var result = await _service.FetchAsync(characterId, mapStageId);
        // No history yet is the normal case for a token that has not moved: 204, not an error
        // (a 404 logged a console error in the browser for every such token).
        if (result == null)
            return NoContent();
        return Ok(result);
    }

    [HttpPost("save")]
    public async Task<IActionResult> Save([FromBody] ExplorationHistoryDto dto)
    {
        await EnsureExplorationAccess(dto.CharacterId, dto.MapStageId, write: true);
        var result = await _service.UpsertAsync(dto);
        return Ok(result);
    }

    [HttpPut]
    public async Task<IActionResult> Update([FromBody] ExplorationHistoryDto dto)
    {
        await EnsureExplorationAccess(dto.CharacterId, dto.MapStageId, write: true);
        var result = await _service.UpdateAsync(dto);
        return Ok(result);
    }

    [HttpDelete("{characterId}/{mapStageId}")]
    public async Task<IActionResult> Delete([FromRoute] Guid characterId, [FromRoute] Guid mapStageId)
    {
        await EnsureExplorationAccess(characterId, mapStageId, write: true);
        await _service.DeleteAsync(characterId, mapStageId);
        return Ok(new { message = "Historique d'exploration supprimé." });
    }

    [HttpDelete("stage/{stageId}")]
    public async Task<IActionResult> ResetByStage([FromRoute] Guid stageId)
    {
        await _access.EnsureStageGameMasterAsync(stageId, UserId);
        await _service.ResetByStageAsync(stageId);
        await _realtime.BroadcastFogReset(stageId.ToString());
        return Ok(new { message = "Exploration réinitialisée." });
    }
}
