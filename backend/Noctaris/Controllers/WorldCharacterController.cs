using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.Exceptions;
using Noctaris.Repositories.WorldRepo;
using Noctaris.Services.CharacterService;
using System.Security.Claims;

[ApiController]
[Route("api/world/{worldId}/characters")]
public class WorldCharacterController : ControllerBase
{
    private readonly ICharacterService _characterService;
    private readonly IWorldRepository _worldRepo;

    public WorldCharacterController(ICharacterService characterService, IWorldRepository worldRepo)
    {
        _characterService = characterService;
        _worldRepo = worldRepo;
    }

    [HttpGet("lore")]
    [Authorize]
    public async Task<IActionResult> GetLoreCharacters([FromRoute] Guid worldId)
    {
        try
        {
            if (!await _worldRepo.IsWorldAccessibleAsync(worldId, GetUserId()))
                throw new AppException("Accès refusé.", 403);
            var result = await _characterService.FetchLoreByWorldAsync(worldId);
            return Ok(result);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }

    [HttpGet]
    [Authorize]
    public async Task<IActionResult> GetAllCharacters([FromRoute] Guid worldId)
    {
        try
        {
            var userId = GetUserId();
            var world = await _worldRepo.FetchWorldByIdAsync(worldId)
                ?? throw new AppException("Univers introuvable.", 404);
            if (world.Owner.Id != userId)
                throw new AppException("Accès refusé.", 403);

            var result = await _characterService.FetchAllByWorldAsync(worldId);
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
