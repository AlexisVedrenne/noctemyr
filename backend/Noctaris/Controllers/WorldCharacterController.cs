using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.Exceptions;
using Noctaris.Services.CharacterService;
using System.Security.Claims;

[ApiController]
[Route("api/world/{worldId}/characters")]
public class WorldCharacterController : ControllerBase
{
    private readonly ICharacterService _characterService;

    public WorldCharacterController(ICharacterService characterService)
    {
        _characterService = characterService;
    }

    [HttpGet("lore")]
    [Authorize]
    public async Task<IActionResult> GetLoreCharacters([FromRoute] Guid worldId)
    {
        try
        {
            var result = await _characterService.FetchLoreByWorldAsync(worldId);
            return Ok(result);
        }
        catch (AppException ex) { return StatusCode(ex.StatusCode, new { message = ex.Message }); }
        catch (Exception ex) { return StatusCode(500, new { message = ex.Message }); }
    }
}
