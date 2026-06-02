using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.DTOs.GameSystem;
using Noctaris.Exceptions;
using Noctaris.GameSystems;

[ApiController]
[Route("api/gamesystems")]
public class GameSystemController : ControllerBase
{
    private readonly NoctarisContext _db;
    private readonly GameSystemRegistry _registry;

    public GameSystemController(NoctarisContext db, GameSystemRegistry registry)
    {
        _db = db;
        _registry = registry;
    }

    /// <summary>
    /// Liste publique — systèmes visibles et non dépréciés, triés par SortOrder.
    /// </summary>
    [HttpGet]
    [Authorize]
    public async Task<IActionResult> GetAll()
    {
        var defs = await _db.GameSystemDefinitions
            .Where(g => g.IsVisible && !g.IsDeprecated)
            .OrderBy(g => g.SortOrder)
            .ToListAsync();

        var result = defs.Select(g => ToDto(g));
        return Ok(result);
    }

    /// <summary>
    /// Liste complète admin — tous les systèmes (incluant invisibles et dépréciés).
    /// </summary>
    [HttpGet("admin")]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<IActionResult> GetAllAdmin()
    {
        var defs = await _db.GameSystemDefinitions
            .OrderBy(g => g.SortOrder)
            .ToListAsync();

        var result = defs.Select(g => ToDto(g));
        return Ok(result);
    }

    /// <summary>
    /// Mise à jour des métadonnées d'un système (admin seulement).
    /// </summary>
    [HttpPut("{id:guid}")]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateGameSystemDefinitionDto dto)
    {
        try
        {
            var def = await _db.GameSystemDefinitions.FindAsync(id);
            if (def is null)
                return NotFound(new { message = "Système de jeu introuvable." });

            def.Description = dto.Description;
            def.RulesContent = dto.RulesContent;
            def.IconUrl = dto.IconUrl;
            def.ConfigJson = dto.ConfigJson;
            def.IsVisible = dto.IsVisible;
            def.IsDeprecated = dto.IsDeprecated;
            def.SortOrder = dto.SortOrder;
            def.UpdatedAt = DateTime.UtcNow;

            await _db.SaveChangesAsync();
            return Ok(ToDto(def));
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception e)
        {
            return StatusCode(500, new { message = e.Message });
        }
    }

    private GameSystemDefinitionDto ToDto(Noctaris.Entities.GameSystemDefinition g) => new()
    {
        Id = g.Id,
        Key = g.Key,
        Label = g.Label,
        Description = g.Description,
        RulesContent = g.RulesContent,
        IconUrl = g.IconUrl,
        ConfigJson = g.ConfigJson,
        IsVisible = g.IsVisible,
        IsDeprecated = g.IsDeprecated,
        SortOrder = g.SortOrder,
        HasImplementation = _registry.Has(g.Key),
    };
}
