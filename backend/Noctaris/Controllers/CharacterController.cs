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
    public CharacterController(ICharacterService characterService, ICampaignAccessService access)
    {
        _characterService = characterService;
        _access = access;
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
        await _access.EnsureMemberAsync(idCampaign, UserId);
        var result = await _characterService.FetchAllByIdCampaign(idCampaign);
        return Ok(result);
    }


    [HttpGet("{id}")]
    [Authorize]
    public async Task<IActionResult> GetCharacter([FromRoute] Guid id, [FromQuery] Guid? campaignId)
    {
        var (contextId, _) = await _access.EnsureCharacterMemberAsync(id, UserId, campaignId);
        CharacterDto characterDto = await _characterService.FetchCharacterById(id, contextId);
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
        var dto = await _characterService.UpdateSheet(id, tokenId, campaignId, patch.GetRawText(), userId, originClientId);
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

    /// <summary>Shared character: this campaign uses the shared version (true) or its own copy (false). GM.</summary>
    [HttpPut("{id}/sync")]
    [Authorize]
    public async Task<IActionResult> SetSync([FromRoute] Guid id, [FromQuery] Guid campaignId, [FromBody] SetCharacterSyncDto body)
    {
        var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;
        await _access.EnsureCharacterMemberAsync(id, UserId, campaignId);
        await _access.EnsureGameMasterAsync(campaignId, UserId);
        var dto = await _characterService.SetSyncAsync(id, campaignId, body.IsSynced, originClientId);
        return Ok(dto);
    }

    [HttpGet("folders/campaign/{campaignId}")]
    [Authorize]
    public async Task<IActionResult> GetFolders([FromRoute] Guid campaignId)
    {
        await _access.EnsureMemberAsync(campaignId, UserId);
        var folders = await _characterService.FetchFoldersByCampaign(campaignId);
        return Ok(folders);
    }

    [HttpPost("folders")]
    [Authorize]
    public async Task<IActionResult> CreateFolder([FromBody] CharacterFolderDto folderDto)
    {
        await _access.EnsureGameMasterAsync(folderDto.CampaignId, UserId);
        var dto = await _characterService.CreateFolder(folderDto);
        return Ok(new { dto, message = "Dossier créé." });
    }

    [HttpPut("folders")]
    [Authorize]
    public async Task<IActionResult> UpdateFolder([FromBody] CharacterFolderDto folderDto)
    {
        await _access.EnsureGameMasterAsync(await _access.GetCampaignIdForCharacterFolderAsync(folderDto.Id), UserId);
        var dto = await _characterService.UpdateFolder(folderDto);
        return Ok(new { dto, message = "Dossier mis à jour." });
    }

    [HttpDelete("folders/{id}")]
    [Authorize]
    public async Task<IActionResult> DeleteFolder([FromRoute] Guid id)
    {
        await _access.EnsureGameMasterAsync(await _access.GetCampaignIdForCharacterFolderAsync(id), UserId);
        await _characterService.DeleteFolder(id);
        return Ok(new { message = "Dossier supprimé." });
    }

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

