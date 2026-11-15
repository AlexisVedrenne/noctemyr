using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Noctaris.DTOs.Media;
using Noctaris.DTOs.World;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Services.MediaService;
using System.Security.Claims;

[ApiController]
[Route("api/media")]
public class MediaController : ControllerBase
{
    private readonly IMediaService _mediaService;
    private readonly IWebHostEnvironment _env;

    public MediaController(IMediaService mediaService, IWebHostEnvironment env)
    {
        _mediaService = mediaService;
        _env = env;
    }

    [RequestSizeLimit(200 * 1024 * 1024)]
    [RequestFormLimits(MultipartBodyLengthLimit = 200 * 1024 * 1024L)]
    [HttpPost("upload")]
    [Authorize()]
    public async Task<IActionResult> UploadInFolder([FromForm] IFormFile file,[FromForm] Guid folderId)
    {
        try
        {
            string? userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

            if (string.IsNullOrEmpty(userIdClaim))
                return Unauthorized(new { message = "Token invalide ou utilisateur non trouvé." });

            Guid userId = Guid.Parse(userIdClaim);
            var media = await _mediaService.UploadMedia(file, folderId, userId);
            return Ok(media);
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
    [RequestSizeLimit(200 * 1024 * 1024)]
    [RequestFormLimits(MultipartBodyLengthLimit = 200 * 1024 * 1024L)]
    [HttpPost("upload/file")]
    [Authorize()]
    public async Task<IActionResult> UploadFile([FromForm] IFormFile file, [FromForm] Guid entityId, [FromForm] string entityType)
    {
        try
        {
            string? userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

            if (string.IsNullOrEmpty(userIdClaim))
                return Unauthorized(new { message = "Token invalide ou utilisateur non trouvé." });

            Guid userId = Guid.Parse(userIdClaim);
            var media = await _mediaService.UploadAndLinkFile(file, entityId, entityType, userId);
            return Ok(media);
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

    [Authorize]
    [HttpGet("file/{id}")]
    public async Task<IActionResult> GetFile([FromRoute] Guid id, [FromQuery] bool thumbnail = false)
    {
        try
        {
            string? userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdClaim))
                return Unauthorized(new { message = "Token invalide ou utilisateur non trouvé." });
            Guid userId = Guid.Parse(userIdClaim);

            MediaFileDto media = await _mediaService.FetchFile(id, userId);

            var filePath = media.Path;
            if (thumbnail)
            {
                var ext = Path.GetExtension(filePath);
                var baseName = Path.GetFileNameWithoutExtension(filePath);
                var dir = Path.GetDirectoryName(filePath);
                filePath = Path.Combine(dir!, $"{baseName}_thumbnail{ext}");
            }

            var uploadsRoot = Path.GetFullPath(Path.Combine(_env.ContentRootPath, "uploads"));
            var resolved = Path.GetFullPath(filePath);
            if (!resolved.StartsWith(uploadsRoot + Path.DirectorySeparatorChar))
                return Forbid();

            if (!System.IO.File.Exists(resolved))
                return NotFound();

            return PhysicalFile(resolved, media.MimeType);
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Erreur lors de la récupération du fichier : {ex.Message}" });
        }
    }

    private static readonly HashSet<string> _allowedEntityTypes = new(StringComparer.OrdinalIgnoreCase)
        { "Campaign", "World", "Character", "Map" };

    [Authorize]
    [HttpGet("folder/{entityTyp}/{entityId}")]
    public async Task<IActionResult> GetAllFolder([FromRoute] Guid entityId, [FromRoute] string entityTyp)
    {
        try
        {
            if (!_allowedEntityTypes.Contains(entityTyp))
                return BadRequest(new { message = "Type d'entité invalide." });

            string? userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdClaim))
                return Unauthorized(new { message = "Token invalide ou utilisateur non trouvé." });
            Guid userId = Guid.Parse(userIdClaim);

            var dossiers = await _mediaService.FetchAllFolderByEntity(entityId, entityTyp, userId);
            return Ok(dossiers);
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

    [HttpDelete("{id}")]
    [Authorize()]
    public async Task<IActionResult> DeleteMedia([FromRoute] Guid id)
    {
        try
        {
            
            return Ok(new { message = "Type supprimé." });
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
    [HttpPost("folder")]
    [Authorize()]
    public async Task<IActionResult> CreateFolder([FromBody] CreateFolderDto dto)
    {
        try
        {
            string? userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

            if (string.IsNullOrEmpty(userIdClaim))
                return Unauthorized(new { message = "Token invalide ou utilisateur non trouvé." });

            Guid userId = Guid.Parse(userIdClaim);
            var folder = await _mediaService.CreateFolder(dto.EntityId, dto.EntityType,dto.Name, userId,dto.ParentId);
            return Ok(new { message = "Dossier créer.",folder });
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
    [HttpPost("folder/rename")]
    [Authorize()]
    public async Task<IActionResult> RenameFolder([FromBody] MediaFolderDto dto)
    {
        try
        {
            if (!Guid.TryParse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
                return Unauthorized();
            await _mediaService.RenameFolder(dto, userId);
            return Ok(new { message = "Dossier Renomé." });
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
    [HttpDelete("folder/{id}")]
    [Authorize()]
    public async Task<IActionResult> DeleteFolder([FromRoute] Guid id)
    {
        try
        {
            if (!Guid.TryParse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
                return Unauthorized();
            await _mediaService.DeleteFolderRecursiveAsync(id, userId);
            return Ok(new { message = "Dossier supprimé." });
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
    [HttpDelete("file/{id}")]
    [Authorize()]
    public async Task<IActionResult> DeleteFile([FromRoute] Guid id)
    {
        try
        {
            if (!Guid.TryParse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
                return Unauthorized();
            await _mediaService.DeleteMediaFile(id, userId);
            return Ok(new { message = "Fichier supprimé." });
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

    [HttpPut("file/{id}/resource")]
    [Authorize]
    public async Task<IActionResult> ToggleResource([FromRoute] Guid id, [FromBody] bool isResource)
    {
        try
        {
            string? userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdClaim))
                return Unauthorized(new { message = "Token invalide." });
            Guid userId = Guid.Parse(userIdClaim);
            await _mediaService.ToggleResource(id, userId, isResource);
            return Ok(new { message = "Statut ressource mis à jour." });
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = ex.Message });
        }
    }

    [HttpGet("resources")]
    [Authorize]
    public async Task<IActionResult> GetResources([FromQuery] string? mimeType)
    {
        try
        {
            string? userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(userIdClaim))
                return Unauthorized(new { message = "Token invalide." });
            Guid userId = Guid.Parse(userIdClaim);
            var resources = await _mediaService.FetchResources(userId, mimeType);
            return Ok(resources);
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = ex.Message });
        }
    }
}

