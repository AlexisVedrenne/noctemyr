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
        try
        {
            string? userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

            if (string.IsNullOrEmpty(userIdClaim))
                return Unauthorized(new { message = "Token invalide ou utilisateur non trouvé." });

            Guid userId = Guid.Parse(userIdClaim);

            var result = await _characterService.FetchAllByIdUser(userId);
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
    [HttpGet("all/campaign/{idCampaign}")]
    [Authorize]
    public async Task<IActionResult> GetAllCharacter([FromRoute] Guid idCampaign)
    {
        try
        {
            await _access.EnsureMemberAsync(idCampaign, UserId);
            var result = await _characterService.FetchAllByIdCampaign(idCampaign);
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
    public async Task<IActionResult> GetCharacter([FromRoute] Guid id)
    {
        try
        {
            await _access.EnsureCharacterMemberAsync(id, UserId);
            CharacterDto characterDto = await _characterService.FetchCharacterById(id);
            return Ok(characterDto);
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

    [HttpPost]
    [Authorize]
    public async Task<IActionResult> CreateCharacter([FromBody] CharacterDto characterDto)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? null;
            await _access.EnsureGameMasterAsync(characterDto.Campaign?.Id ?? Guid.Empty, UserId);
            CharacterDto dto = await _characterService.CreateCharacter(characterDto, originClientId);
            return Ok(new { dto, message = "Personnage créé." });
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue lors de la création d'un personnage : {ex.Message}" });
        }
    }

    [HttpPut]
    [Authorize]
    public async Task<IActionResult> UpdateCharacter([FromBody] CharacterDto characterDto)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? null;
            await _access.EnsureGameMasterAsync((await _access.EnsureCharacterMemberAsync(characterDto.Id, UserId)).CampaignId, UserId);
            await _characterService.UpdateCharacter(characterDto, originClientId);
            return Ok(new { message = "Personnage mis à jour." });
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
    [HttpPut("{id}/sheet")]
    [Authorize]
    public async Task<IActionResult> UpdateSheet([FromRoute] Guid id, [FromBody] System.Text.Json.JsonElement patch)
    {
        try
        {
            string? userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdClaim)) return Unauthorized();
            var userId = Guid.Parse(userIdClaim);
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? null;
            var dto = await _characterService.UpdateSheet(id, patch.GetRawText(), userId, originClientId);
            return Ok(dto);
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Erreur lors de la mise à jour de la fiche : {ex.Message}" });
        }
    }

    [HttpGet("{id}/wardrobe")]
    [Authorize]
    public async Task<IActionResult> GetWardrobe([FromRoute] Guid id)
    {
        try
        {
            await _access.EnsureCharacterMemberAsync(id, UserId);
            var images = await _characterService.GetWardrobeImages(id);
            return Ok(images);
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Erreur lors de la récupération de la garde-robe : {ex.Message}" });
        }
    }

    [HttpPut("{id}/wardrobe/skin")]
    [Authorize]
    public async Task<IActionResult> SetSkin([FromRoute] Guid id, [FromBody] SetWardrobeSkinDto body)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? null;
            await _access.EnsureCanControlCharacterAsync(id, UserId);
            var dto = await _characterService.SetWardrobeSkin(id, body.MediaFileId, originClientId);
            return Ok(dto);
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Erreur lors de la mise à jour du skin : {ex.Message}" });
        }
    }

    [HttpGet("folders/campaign/{campaignId}")]
    [Authorize]
    public async Task<IActionResult> GetFolders([FromRoute] Guid campaignId)
    {
        try
        {
            await _access.EnsureMemberAsync(campaignId, UserId);
            var folders = await _characterService.FetchFoldersByCampaign(campaignId);
            return Ok(folders);
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Erreur lors de la récupération des dossiers : {ex.Message}" });
        }
    }

    [HttpPost("folders")]
    [Authorize]
    public async Task<IActionResult> CreateFolder([FromBody] CharacterFolderDto folderDto)
    {
        try
        {
            await _access.EnsureGameMasterAsync(folderDto.CampaignId, UserId);
            var dto = await _characterService.CreateFolder(folderDto);
            return Ok(new { dto, message = "Dossier créé." });
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Erreur lors de la création du dossier : {ex.Message}" });
        }
    }

    [HttpPut("folders")]
    [Authorize]
    public async Task<IActionResult> UpdateFolder([FromBody] CharacterFolderDto folderDto)
    {
        try
        {
            await _access.EnsureGameMasterAsync(await _access.GetCampaignIdForCharacterFolderAsync(folderDto.Id), UserId);
            var dto = await _characterService.UpdateFolder(folderDto);
            return Ok(new { dto, message = "Dossier mis à jour." });
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Erreur lors de la mise à jour du dossier : {ex.Message}" });
        }
    }

    [HttpDelete("folders/{id}")]
    [Authorize]
    public async Task<IActionResult> DeleteFolder([FromRoute] Guid id)
    {
        try
        {
            await _access.EnsureGameMasterAsync(await _access.GetCampaignIdForCharacterFolderAsync(id), UserId);
            await _characterService.DeleteFolder(id);
            return Ok(new { message = "Dossier supprimé." });
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Erreur lors de la suppression du dossier : {ex.Message}" });
        }
    }

    [HttpDelete("{id}")]
    [Authorize]
    public async Task<IActionResult> DeleteCharacter([FromRoute] Guid id)
    {
        try
        {
            string? userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdClaim))
            {
                throw new AppException("Token invalide ou utilisateur non trouvé.");
            }
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault() ?? null;
            Guid userId = Guid.Parse(userIdClaim);
            await _access.EnsureGameMasterAsync((await _access.EnsureCharacterMemberAsync(id, userId)).CampaignId, userId);
            await _characterService.DeleteCharacter(id, userId, originClientId);
            return Ok(new { message = "Personnage supprimé." });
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

