using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.World;
using Noctaris.Exceptions;
using Noctaris.Repositories.WorldRepo;
using Noctaris.Services.Lore;
using System.Security.Claims;

[ApiController]
[Route("api/world/{worldId}/lore")]
public class LoreController : ControllerBase
{
    private readonly ILoreService _loreService;
    private readonly IWorldRepository _worldRepo;

    public LoreController(ILoreService loreService, IWorldRepository worldRepo)
    {
        _loreService = loreService;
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
            var result = await _loreService.FetchByWorldAsync(worldId, isOwner);
            return Ok(result);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpGet("character/{characterId}")]
    [Authorize]
    public async Task<IActionResult> GetByCharacter([FromRoute] Guid worldId, [FromRoute] Guid characterId)
    {
        try
        {
            var userId = GetUserId();
            var world = await _worldRepo.FetchWorldByIdAsync(worldId);
            var isOwner = world != null && world.Owner.Id == userId;
            if (!await _worldRepo.IsWorldAccessibleAsync(worldId, userId))
                throw new AppException("Accès refusé.", 403);
            var result = await _loreService.FetchByCharacterAsync(worldId, characterId, isOwner);
            return Ok(result);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPost]
    [Authorize]
    public async Task<IActionResult> Create([FromRoute] Guid worldId, [FromBody] CreateLoreArticleDto dto)
    {
        try
        {
            dto.WorldId = worldId;
            var userId = GetUserId();
            var result = await _loreService.CreateAsync(dto, userId);
            return Ok(new { dto = result, message = "Article créé." });
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpPut("{id}")]
    [Authorize]
    public async Task<IActionResult> Update([FromRoute] Guid worldId, [FromRoute] Guid id, [FromBody] UpdateLoreArticleDto dto)
    {
        try
        {
            dto.Id = id;
            var userId = GetUserId();
            var result = await _loreService.UpdateAsync(worldId, dto, userId);
            return Ok(new { dto = result, message = "Article mis à jour." });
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
            await _loreService.DeleteAsync(worldId, id, userId);
            return Ok(new { message = "Article supprimé." });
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
