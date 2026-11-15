using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.Exceptions;
using Noctaris.Services.Access;
using Noctaris.Services.MapExport;
using System.Security.Claims;

[ApiController]
[Route("api/campaign/{campaignId}/maps")]
public class MapExportController : ControllerBase
{
    private readonly IMapExportService _exportService;
    private readonly ICampaignAccessService _access;

    public MapExportController(IMapExportService exportService, ICampaignAccessService access)
    {
        _exportService = exportService;
        _access = access;
    }

    [HttpGet("export")]
    [Authorize]
    public async Task<IActionResult> Export(
        [FromRoute] Guid campaignId,
        [FromQuery] string? mapIds)
    {
        try
        {
            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            List<Guid>? ids = null;
            if (!string.IsNullOrWhiteSpace(mapIds))
            {
                ids = mapIds.Split(',', StringSplitOptions.RemoveEmptyEntries)
                    .Select(s => Guid.TryParse(s.Trim(), out var g) ? g : (Guid?)null)
                    .Where(g => g.HasValue)
                    .Select(g => g!.Value)
                    .ToList();
            }

            await _access.EnsureGameMasterAsync(campaignId, userId);
            var stream = await _exportService.ExportAsync(campaignId, ids, userId);
            var filename = $"maps-export-{DateTime.UtcNow:yyyy-MM-dd}.zip";
            return File(stream, "application/zip", filename);
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Erreur lors de l'export : {ex.Message}" });
        }
    }

    [HttpPost("import")]
    [Authorize]
    [DisableRequestSizeLimit]
    [RequestFormLimits(MultipartBodyLengthLimit = long.MaxValue, ValueLengthLimit = int.MaxValue)]
    public async Task<IActionResult> Import(
        [FromRoute] Guid campaignId,
        IFormFile file)
    {
        try
        {
            if (file == null || file.Length == 0)
                return BadRequest(new { message = "Fichier ZIP requis." });

            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            await _access.EnsureGameMasterAsync(campaignId, userId);
            var result = await _exportService.ImportAsync(campaignId, file, userId);
            return Ok(result);
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Erreur lors de l'import : {ex.Message}" });
        }
    }
}
