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
    /// Liste publique — tous les systèmes avec leurs indicateurs, triés par SortOrder
    /// (les écrans ne proposent que les visibles non dépréciés à la création).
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

    /// <summary>Nouvel ordre d'affichage : la liste complète des ids, dans l'ordre voulu.</summary>
    [HttpPut("order")]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<IActionResult> Reorder([FromBody] GameSystemOrderDto dto)
    {
        return Ok(await _gameSystems.ReorderAsync(dto.Ids));
    }

    /// <summary>Proposé ou non, obsolète ou non (admin seulement). Le reste vient du code du système.</summary>
    [HttpPut("{id:guid}")]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateGameSystemDefinitionDto dto)
    {
        return Ok(await _gameSystems.UpdateAsync(id, dto));
    }
}
