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
        var userId = GetUserId();
        var world = await _worldRepo.FetchWorldByIdAsync(worldId);
        var isOwner = world != null && world.Owner.Id == userId;
        if (!await _worldRepo.IsWorldAccessibleAsync(worldId, userId))
            throw new AppException("Accès refusé.", 403);
        var result = await _loreService.FetchByWorldAsync(worldId, userId, isOwner);
        return Ok(result);
    }

    [HttpGet("character/{characterId}")]
    [Authorize]
    public async Task<IActionResult> GetByCharacter([FromRoute] Guid worldId, [FromRoute] Guid characterId)
    {
        var userId = GetUserId();
        var world = await _worldRepo.FetchWorldByIdAsync(worldId);
        var isOwner = world != null && world.Owner.Id == userId;
        if (!await _worldRepo.IsWorldAccessibleAsync(worldId, userId))
            throw new AppException("Accès refusé.", 403);
        var result = await _loreService.FetchByCharacterAsync(worldId, characterId, userId, isOwner);
        return Ok(result);
    }

    [HttpPost]
    [Authorize]
    public async Task<IActionResult> Create([FromRoute] Guid worldId, [FromBody] CreateLoreArticleDto dto)
    {
        dto.WorldId = worldId;
        var userId = GetUserId();
        var result = await _loreService.CreateAsync(dto, userId);
        return Ok(new { dto = result, message = "Article créé." });
    }

    [HttpPut("{id}")]
    [Authorize]
    public async Task<IActionResult> Update([FromRoute] Guid worldId, [FromRoute] Guid id, [FromBody] UpdateLoreArticleDto dto)
    {
        dto.Id = id;
        var userId = GetUserId();
        var result = await _loreService.UpdateAsync(worldId, dto, userId);
        return Ok(new { dto = result, message = "Article mis à jour." });
    }

    [HttpDelete("{id}")]
    [Authorize]
    public async Task<IActionResult> Delete([FromRoute] Guid worldId, [FromRoute] Guid id)
    {
        var userId = GetUserId();
        await _loreService.DeleteAsync(worldId, id, userId);
        return Ok(new { message = "Article supprimé." });
    }

    private Guid GetUserId()
    {
        var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(claim)) throw new AppException("Token invalide.", 401);
        return Guid.Parse(claim);
    }
}
