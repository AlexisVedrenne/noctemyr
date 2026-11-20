using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.GameSystem;
using Noctaris.Services.GameSystemDefinitions;

[ApiController]
[Route("api/gamesystems")]
public class GameSystemController : ControllerBase
{
    private readonly IGameSystemDefinitionService _gameSystems;

    public GameSystemController(IGameSystemDefinitionService gameSystems)
    {
        _gameSystems = gameSystems;
    }

    /// <summary>
    /// Liste publique — systèmes visibles et non dépréciés, triés par SortOrder.
    /// </summary>
    [HttpGet]
    [Authorize]
    public async Task<IActionResult> GetAll()
    {
        return Ok(await _gameSystems.GetPublicAsync());
    }

    /// <summary>
    /// Liste complète admin — tous les systèmes (incluant invisibles et dépréciés).
    /// </summary>
    [HttpGet("admin")]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<IActionResult> GetAllAdmin()
    {
        return Ok(await _gameSystems.GetAllAsync());
    }

    /// <summary>
    /// Mise à jour des métadonnées d'un système (admin seulement).
    /// </summary>
    [HttpPut("{id:guid}")]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateGameSystemDefinitionDto dto)
    {
        return Ok(await _gameSystems.UpdateAsync(id, dto));
    }
}
