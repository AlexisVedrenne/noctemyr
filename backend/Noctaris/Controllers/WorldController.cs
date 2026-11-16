using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.World;
using Noctaris.Exceptions;
using Noctaris.Services.WorldService;
using System.Security.Claims;

[ApiController]
[Route("api/world")]
public class WorldController : ControllerBase
{
    private readonly IWorldService _worldService;
    public WorldController(IWorldService worldService)
    {
        _worldService = worldService;
    }

    [HttpGet("all")]
    [Authorize]
    public async Task<IActionResult> GetAllWorld()
    {
        string? userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

        if (string.IsNullOrEmpty(userIdClaim))
            return Unauthorized(new { message = "Token invalide ou utilisateur non trouvé." });

        Guid userId = Guid.Parse(userIdClaim);

        var result = await _worldService.FetchAllByIdUser(userId);
        return Ok(result);
    }
    [HttpGet("players/{id}")]
    [Authorize]
    public async Task<IActionResult> GetAllPlayer([FromRoute] Guid id)
    {
        string? userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(userIdClaim))
            return Unauthorized(new { message = "Token invalide ou utilisateur non trouvé." });
        Guid userId = Guid.Parse(userIdClaim);

        var result = await _worldService.FetchWorldPlayerAsync(id, userId);
        return Ok(result);
    }

    [HttpGet("{id}")]
    [Authorize]
    public async Task<IActionResult> GetWorld([FromRoute] Guid id)
    {
        string? userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(userIdClaim))
            return Unauthorized(new { message = "Token invalide ou utilisateur non trouvé." });
        Guid userId = Guid.Parse(userIdClaim);

        WorldDto worldDto = await _worldService.FetchWorldById(id, userId);
        return Ok(worldDto);
    }

    [HttpPost]
    [Authorize()]
    public async Task<IActionResult> CreateWorld([FromBody] WorldDto worldDto)
    {
        if (!Guid.TryParse(User.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var ownerId))
            return Unauthorized();
        Guid id = await _worldService.CreateWorld(worldDto, ownerId);
        return Ok(new { id, message = "Univers créé." });
    }

    [HttpPut]
    [Authorize()]
    public async Task<IActionResult> UpdateWorld([FromBody] WorldDto worldDto)
    {
        string? userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

        if (string.IsNullOrEmpty(userIdClaim))
        {
            throw new AppException("Token invalide ou utilisateur non trouvé.");
        }
        Guid userId = Guid.Parse(userIdClaim);
        if(worldDto.Owner.Id != userId)
        {
            throw new AppException("Vous n'êtes pas le propriétaire de cette univers");
        }
        await _worldService.UpdateWorld(worldDto, userId);
        return Ok(new {  message = "Univers mis à jour." });
    }
    [HttpDelete("{id}")]
    [Authorize()]
    public async Task<IActionResult> DeleteWorld([FromRoute] Guid id)
    {
        string? userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (string.IsNullOrEmpty(userIdClaim))
        {
            throw new AppException("Token invalide ou utilisateur non trouvé.");
        }
        Guid userId = Guid.Parse(userIdClaim);
        await _worldService.DeleteWorld(id,userId);
        return Ok(new { message = "Univers supprimé." });
    }
}

