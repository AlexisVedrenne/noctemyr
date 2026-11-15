using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.MapPin;
using Noctaris.Exceptions;
using Noctaris.Services.MapPinService;
using System.Security.Claims;

[ApiController]
[Route("api/mappin")]
public class MapPinController : ControllerBase
{
    private readonly IMapPinService _service;

    public MapPinController(IMapPinService service)
    {
        _service = service;
    }

    [HttpGet("stage/{stageId}")]
    [Authorize]
    public async Task<IActionResult> GetAllByStage([FromRoute] Guid stageId)
    {
        try
        {
            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var result = await _service.FetchAllByStage(stageId, userId);
            return Ok(result);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = $"Une erreur est survenue : {ex.Message}" }); }
    }

    [HttpPost]
    [Authorize]
    public async Task<IActionResult> Create([FromBody] CreateMapPinDto dto)
    {
        try
        {
            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault();
            var result = await _service.Create(dto, userId, originClientId);
            return Ok(result);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = $"Une erreur est survenue : {ex.Message}" }); }
    }

    [HttpPut("{id}")]
    [Authorize]
    public async Task<IActionResult> Update([FromRoute] Guid id, [FromBody] UpdateMapPinDto dto)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault();
            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            var result = await _service.Update(id, dto, userId, originClientId);
            return Ok(result);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = $"Une erreur est survenue : {ex.Message}" }); }
    }

    [HttpDelete("{id}")]
    [Authorize]
    public async Task<IActionResult> Delete([FromRoute] Guid id)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault();
            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            await _service.Delete(id, userId, originClientId);
            return Ok(new { message = "Épingle supprimée." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = $"Une erreur est survenue : {ex.Message}" }); }
    }

    [HttpPut("{id}/visibility")]
    [Authorize]
    public async Task<IActionResult> SetVisibility([FromRoute] Guid id, [FromBody] SetVisibilityDto dto)
    {
        try
        {
            var originClientId = Request.Headers["X-Client-Id"].FirstOrDefault();
            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            await _service.SetVisibility(id, dto.IsVisible, userId, originClientId);
            return Ok(new { message = "Visibilité mise à jour." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = $"Une erreur est survenue : {ex.Message}" }); }
    }

    [HttpPost("{id}/trigger")]
    [Authorize]
    public async Task<IActionResult> LogTrigger([FromRoute] Guid id)
    {
        try
        {
            var userId = Guid.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
            await _service.LogTrigger(id, userId);
            return Ok(new { message = "Déclenchement enregistré." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = $"Une erreur est survenue : {ex.Message}" }); }
    }
}

public class SetVisibilityDto
{
    public bool IsVisible { get; set; }
}
