using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.World;
using Noctaris.Exceptions;
using Noctaris.Services.Access;
using Noctaris.Services.CharacterService;
using System.Security.Claims;
using Noctaris.DTOs.Media;

[ApiController]
[Route("api/character")]
public class CharacterController : ControllerBase
{
    private readonly ICharacterService _characterService;
    private readonly ICampaignAccessService _access;
    private readonly ICharacterSharingService _sharing;
    private readonly ICharacterSheetService _sheets;
    private readonly ICharacterFolderService _folders;
    private readonly PlayersViews _playersViews;
    public CharacterController(ICharacterService characterService, ICampaignAccessService access, ICharacterSharingService sharing,
        ICharacterSheetService sheets, ICharacterFolderService folders, PlayersViews playersViews)
    {
        _playersViews = playersViews;
        _characterService = characterService;
        _access = access;
        _sharing = sharing;
        _sheets = sheets;
        _folders = folders;
    }

    private Guid UserId => Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id)
        ? id
        : throw new AppException("Token invalide.", 401);

    [HttpGet("all")]
    [Authorize]
    public async Task<IActionResult> GetAllCharacter()
    {
        string? userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

        if (string.IsNullOrEmpty(userIdClaim))
            return Unauthorized(new { message = "Token invalide ou utilisateur non trouvé." });

        Guid userId = Guid.Parse(userIdClaim);

        var result = await _characterService.FetchAllByIdUser(userId);
        return Ok(result);
    }
    [HttpGet("all/campaign/{idCampaign}")]
    [Authorize]
    public async Task<IActionResult> GetAllCharacter([FromRoute] Guid idCampaign)
    {
        var isGm = await _access.EnsureMemberAsync(idCampaign, UserId);
        var result = await _playersViews.ForViewerAsync(idCampaign, await _characterService.FetchAllByIdCampaign(idCampaign), isGm);
        return Ok(result);
    }

    [HttpGet("{id}")]
    [Authorize]
    public async Task<IActionResult> GetCharacter([FromRoute] Guid id, [FromQuery] Guid? campaignId)
    {
        var (contextId, isGm) = await _access.EnsureCharacterMemberAsync(id, UserId, campaignId);
        CharacterDto characterDto = await _characterService.FetchCharacterById(id, contextId);
        if (!isGm) characterDto = await _playersViews.OfAsync(contextId, characterDto) ?? characterDto;
        return Ok(characterDto);
    }

    [HttpPost]
    [Authorize]
    public async Task<IActionResult> CreateCharacter([FromBody] CharacterDto characterDto)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureGameMasterAsync(characterDto.Campaign?.Id ?? Guid.Empty, UserId);
        CharacterDto dto = await _characterService.CreateCharacter(characterDto, originClientId);
        return Ok(new { dto, message = "Personnage créé." });
    }

    [HttpPut]
    [Authorize]
    public async Task<IActionResult> UpdateCharacter([FromBody] CharacterDto characterDto, [FromQuery] Guid? campaignId)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        // campaignId = campaign the GM edits from (a shared character takes part in several); null = origin.
        var (contextId, _) = await _access.EnsureCharacterMemberAsync(characterDto.Id, UserId, campaignId);
        await _access.EnsureGameMasterAsync(contextId, UserId);
        await _characterService.UpdateCharacter(characterDto, contextId, originClientId);
        return Ok(new { message = "Personnage mis à jour." });
    }
    [HttpPut("{id}/sheet")]
    [Authorize]
    public async Task<IActionResult> UpdateSheet([FromRoute] Guid id, [FromQuery] Guid? tokenId, [FromQuery] Guid? campaignId, [FromBody] System.Text.Json.JsonElement patch)
    {
        string? userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(userIdClaim)) return Unauthorized();
        var userId = Guid.Parse(userIdClaim);
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        var dto = await _sheets.UpdateSheet(id, tokenId, campaignId, patch.GetRawText(), userId, originClientId);
        return Ok(dto);
    }

    [HttpGet("{id}/wardrobe")]
    [Authorize]
    public async Task<IActionResult> GetWardrobe([FromRoute] Guid id, [FromQuery] Guid? campaignId)
    {
        var (contextId, _) = await _access.EnsureCharacterMemberAsync(id, UserId, campaignId);
        var images = await _characterService.GetWardrobeImages(id, contextId);
        return Ok(images);
    }

    [HttpPut("{id}/wardrobe/skin")]
    [Authorize]
    public async Task<IActionResult> SetSkin([FromRoute] Guid id, [FromBody] SetWardrobeSkinDto body, [FromQuery] Guid? campaignId)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        var contextId = await _access.EnsureCanControlCharacterAsync(id, UserId, campaignId: campaignId);
        var dto = await _characterService.SetWardrobeSkin(id, body.MediaFileId, contextId, originClientId);
        return Ok(dto);
    }

    /// <summary>Torch: turn the character's light on or off. GM, or the player who owns it (even when sheet editing is off).</summary>
    [HttpPut("{id}/light")]
    [Authorize]
    public async Task<IActionResult> SetLight([FromRoute] Guid id, [FromBody] SetCharacterLightDto body, [FromQuery] Guid? campaignId)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        var contextId = await _access.EnsureCanControlCharacterAsync(id, UserId, campaignId: campaignId);
        var dto = await _characterService.SetLightEnabledAsync(id, body.Enabled, contextId, originClientId);
        return Ok(dto);
    }

    /// <summary>Shared character: this campaign uses the shared version (true) or its own copy (false). GM.</summary>
    [HttpPut("{id}/sync")]
    [Authorize]
    public async Task<IActionResult> SetSync([FromRoute] Guid id, [FromQuery] Guid campaignId, [FromBody] SetCharacterSyncDto body)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureCharacterMemberAsync(id, UserId, campaignId);
        await _access.EnsureGameMasterAsync(campaignId, UserId);
        var dto = await _sharing.SetSyncAsync(id, campaignId, body.IsSynced, originClientId);
        return Ok(dto);
    }

    [HttpGet("folders/campaign/{campaignId}")]
    [Authorize]
    public async Task<IActionResult> GetFolders([FromRoute] Guid campaignId)
    {
        await _access.EnsureMemberAsync(campaignId, UserId);
        var folders = await _folders.FetchFoldersByCampaign(campaignId);
        return Ok(folders);
    }

    [HttpPost("folders")]
    [Authorize]
    public async Task<IActionResult> CreateFolder([FromBody] CharacterFolderDto folderDto)
    {
        await _access.EnsureGameMasterAsync(folderDto.CampaignId, UserId);
        var dto = await _folders.CreateFolder(folderDto);
        return Ok(new { dto, message = "Dossier créé." });
    }

    [HttpPut("folders")]
    [Authorize]
    public async Task<IActionResult> UpdateFolder([FromBody] CharacterFolderDto folderDto)
    {
        await _access.EnsureGameMasterAsync(await _access.GetCampaignIdForCharacterFolderAsync(folderDto.Id), UserId);
        var dto = await _folders.UpdateFolder(folderDto);
        return Ok(new { dto, message = "Dossier mis à jour." });
    }

    [HttpDelete("folders/{id}")]
    [Authorize]
    public async Task<IActionResult> DeleteFolder([FromRoute] Guid id)
    {
        await _access.EnsureGameMasterAsync(await _access.GetCampaignIdForCharacterFolderAsync(id), UserId);
        await _folders.DeleteFolder(id);
        return Ok(new { message = "Dossier supprimé." });
    }

    /// <summary>Characters of the world's campaigns this GM runs, that are not in this campaign yet.</summary>
    [HttpGet("campaign/{campaignId}/available")]
    [Authorize]
    public async Task<IActionResult> GetAvailable([FromRoute] Guid campaignId)
    {
        await _access.EnsureGameMasterAsync(campaignId, UserId);
        return Ok(await _sharing.FetchAvailableAsync(campaignId, UserId));
    }

    /// <summary>Adds a character of another campaign of the world to this one (same character, never a copy).</summary>
    [HttpPost("{id}/campaign/{campaignId}")]
    [Authorize]
    public async Task<IActionResult> AddToCampaign([FromRoute] Guid id, [FromRoute] Guid campaignId, [FromBody] AddCharacterToCampaignDto body)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureGameMasterAsync(campaignId, UserId);
        var dto = await _sharing.AddToCampaignAsync(campaignId, id, body, UserId, originClientId);
        return Ok(new { dto, message = "Personnage ajouté à la campagne." });
    }

    /// <summary>Takes a shared character out of this campaign (it stays in the others).</summary>
    [HttpDelete("{id}/campaign/{campaignId}")]
    [Authorize]
    public async Task<IActionResult> RemoveFromCampaign([FromRoute] Guid id, [FromRoute] Guid campaignId)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureGameMasterAsync(campaignId, UserId);
        await _sharing.RemoveFromCampaignAsync(campaignId, id, originClientId);
        return Ok(new { message = "Personnage retiré de la campagne." });
    }

    /// <summary>Deletes the character everywhere: GM of its origin campaign only.</summary>
    [HttpDelete("{id}")]
    [Authorize]
    public async Task<IActionResult> DeleteCharacter([FromRoute] Guid id)
    {
        string? userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(userIdClaim))
        {
            throw new AppException("Token invalide ou utilisateur non trouvé.");
        }
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        Guid userId = Guid.Parse(userIdClaim);
        await _access.EnsureGameMasterAsync((await _access.EnsureCharacterMemberAsync(id, userId)).CampaignId, userId);
        await _characterService.DeleteCharacter(id, userId, originClientId);
        return Ok(new { message = "Personnage supprimé." });
    }
}

