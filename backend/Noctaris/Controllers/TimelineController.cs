using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.World;
using Noctaris.Exceptions;
using Noctaris.Repositories.WorldRepo;
using Noctaris.Services.Timeline;
using System.Security.Claims;

[ApiController]
[Route("api/world/{worldId}/timeline")]
public class TimelineController : ControllerBase
{
    private readonly ITimelineService _timelineService;
    private readonly IWorldRepository _worldRepo;

    public TimelineController(ITimelineService timelineService, IWorldRepository worldRepo)
    {
        _timelineService = timelineService;
        _worldRepo = worldRepo;
    }

    [HttpGet]
    [Authorize]
    public async Task<IActionResult> GetByWorld([FromRoute] Guid worldId)
    {
        try
        {
            var userId = GetUserId();
            var world = await _worldRepo.FetchWorldByIdAsync(worldId);
            var isOwner = world != null && world.Owner.Id == userId;
            if (!await _worldRepo.IsWorldAccessibleAsync(worldId, userId))
                throw new AppException("Accès refusé.", 403);
            var result = await _timelineService.FetchByWorldAsync(worldId, isOwner);
            return Ok(result);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPost]
    [Authorize]
    public async Task<IActionResult> Create([FromRoute] Guid worldId, [FromBody] CreateTimelineEventDto dto)
    {
        try
        {
            dto.WorldId = worldId;
            var userId = GetUserId();
            var result = await _timelineService.CreateAsync(dto, userId);
            return Ok(new { dto = result, message = "Événement créé." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPut("{id}")]
    [Authorize]
    public async Task<IActionResult> Update([FromRoute] Guid worldId, [FromRoute] Guid id, [FromBody] UpdateTimelineEventDto dto)
    {
        try
        {
            dto.Id = id;
            var userId = GetUserId();
            var result = await _timelineService.UpdateAsync(worldId, dto, userId);
            return Ok(new { dto = result, message = "Événement mis à jour." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpDelete("{id}")]
    [Authorize]
    public async Task<IActionResult> Delete([FromRoute] Guid worldId, [FromRoute] Guid id)
    {
        try
        {
            var userId = GetUserId();
            await _timelineService.DeleteAsync(worldId, id, userId);
            return Ok(new { message = "Événement supprimé." });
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
