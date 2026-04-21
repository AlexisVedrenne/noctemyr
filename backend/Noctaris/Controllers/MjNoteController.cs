using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.Map;
using Noctaris.Exceptions;
using Noctaris.Services.MjNote;
using System.Security.Claims;

[ApiController]
[Route("api/mj-note")]
public class MjNoteController : ControllerBase
{
    private readonly IMjNoteService _service;

    public MjNoteController(IMjNoteService service)
    {
        _service = service;
    }

    [HttpGet("stage/{stageId}")]
    [Authorize]
    public async Task<IActionResult> Get([FromRoute] Guid stageId)
    {
        try
        {
            var userId = GetUserId();
            var note = await _service.GetAsync(stageId, userId);
            if (note == null) return NoContent();
            return Ok(note);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPut]
    [Authorize]
    public async Task<IActionResult> Upsert([FromBody] UpsertMjNoteDto dto)
    {
        try
        {
            var userId = GetUserId();
            var result = await _service.UpsertAsync(dto, userId);
            return Ok(result);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    private Guid GetUserId()
    {
        var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(claim)) throw new AppException("Token invalide.", 401);
        return Guid.Parse(claim);
    }
}
