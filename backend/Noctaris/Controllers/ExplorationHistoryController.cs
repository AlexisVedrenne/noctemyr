using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.Exploration;
using Noctaris.Exceptions;
using Noctaris.Services.ExplorationHistoryService;

[ApiController]
[Route("api/exploration-history")]
[Authorize]
public class ExplorationHistoryController : ControllerBase
{
    private readonly IExplorationHistoryService _service;

    public ExplorationHistoryController(IExplorationHistoryService service)
    {
        _service = service;
    }

    [HttpGet("{characterId}/{mapStageId}")]
    public async Task<IActionResult> Get([FromRoute] Guid characterId, [FromRoute] Guid mapStageId)
    {
        try
        {
            var result = await _service.FetchAsync(characterId, mapStageId);
            if (result == null)
                return NotFound(new { message = "Aucun historique d'exploration trouvé." });
            return Ok(result);
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue : {ex.Message}" });
        }
    }

    [HttpPost("save")]
    public async Task<IActionResult> Save([FromBody] ExplorationHistoryDto dto)
    {
        try
        {
            var result = await _service.UpsertAsync(dto);
            return Ok(result);
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue : {ex.Message}" });
        }
    }

    [HttpPut]
    public async Task<IActionResult> Update([FromBody] ExplorationHistoryDto dto)
    {
        try
        {
            var result = await _service.UpdateAsync(dto);
            return Ok(result);
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue : {ex.Message}" });
        }
    }

    [HttpDelete("{characterId}/{mapStageId}")]
    public async Task<IActionResult> Delete([FromRoute] Guid characterId, [FromRoute] Guid mapStageId)
    {
        try
        {
            await _service.DeleteAsync(characterId, mapStageId);
            return Ok(new { message = "Historique d'exploration supprimé." });
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue : {ex.Message}" });
        }
    }
}
