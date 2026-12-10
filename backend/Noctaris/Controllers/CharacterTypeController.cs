using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.World;
using Noctaris.Exceptions;
using Noctaris.Services.Access;
using Noctaris.Services.CharacterTypeService;
using System.Security.Claims;

/// <summary>Character types: each account manages its own (no global list, no super-admin step).</summary>
[ApiController]
[Route("api/characterType")]
[Authorize]
public class CharacterTypeController : ControllerBase
{
    private readonly ICharacterTypeService _characterTypeService;
    private readonly ICampaignAccessService _access;

    public CharacterTypeController(ICharacterTypeService characterTypeService, ICampaignAccessService access)
    {
        _characterTypeService = characterTypeService;
        _access = access;
    }

    private Guid UserId => Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id)
        ? id
        : throw new AppException("Token invalide.", 401);

    /// <summary>The user's own types ("all" kept for older clients).</summary>
    [HttpGet("mine")]
    [HttpGet("all")]
    public async Task<IActionResult> GetMine()
    {
        return Ok(await _characterTypeService.FetchMine(UserId));
    }

    /// <summary>Types used in a campaign: those of its world's owner. Members only.</summary>
    [HttpGet("campaign/{campaignId}")]
    public async Task<IActionResult> GetForCampaign([FromRoute] Guid campaignId)
    {
        await _access.EnsureMemberAsync(campaignId, UserId);
        return Ok(await _characterTypeService.FetchForCampaign(campaignId));
    }

    [HttpGet("{id}")]
    public async Task<IActionResult> GetCharacterType([FromRoute] Guid id)
    {
        return Ok(await _characterTypeService.FetchCharacterTypeById(id, UserId));
    }

    [HttpPost]
    public async Task<IActionResult> CreateCharacterType([FromBody] CharacterTypeDto characterTypeDto)
    {
        var dto = await _characterTypeService.CreateCharacterType(characterTypeDto, UserId);
        return Ok(new { id = dto.Id, dto, message = "Type créé." });
    }

    [HttpPut]
    public async Task<IActionResult> UpdateCharacterType([FromBody] CharacterTypeDto characterTypeDto)
    {
        await _characterTypeService.UpdateCharacterType(characterTypeDto, UserId);
        return Ok(new { message = "Type mis à jour." });
    }

    /// <summary>Deletes one of the user's types; a used one needs ?replacementId= (its characters move there).</summary>
    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteCharacterType([FromRoute] Guid id, [FromQuery] Guid? replacementId)
    {
        await _characterTypeService.DeleteCharacterType(id, replacementId, UserId);
        return Ok(new { message = "Type supprimé." });
    }
}
