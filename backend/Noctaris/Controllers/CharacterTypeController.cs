using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.World;
using Noctaris.Exceptions;
using Noctaris.Services.CharacterTypeService;
using System.Security.Claims;

[ApiController]
[Route("api/characterType")]
public class CharacterTypeController : ControllerBase
{
    private readonly ICharacterTypeService _characterTypeService;
    public CharacterTypeController(ICharacterTypeService characterTypeService)
    {
        _characterTypeService = characterTypeService;
    }

    [HttpGet("all")]
    [Authorize]
    public async Task<IActionResult> GetAllCharacterType()
    {
        try
        {
            var result = await _characterTypeService.FetchAll();
            return Ok(result);
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue lors de la récupération d'un univers : {ex.Message}" });
        }
    }

    [HttpGet("{id}")]
    [Authorize]
    public async Task<IActionResult> GetCharacterType([FromRoute] Guid id)
    {
        try
        {
            CharacterTypeDto characterTypeDto = await _characterTypeService.FetchCharacterTypeById(id);
            return Ok(characterTypeDto);
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue lors de la récupération d'un univers : {ex.Message}" });
        }
    }

    [HttpPost]
    [Authorize(Roles ="Administrateur")]
    public async Task<IActionResult> CreateCharacterType([FromBody] CharacterTypeDto characterTypeDto)
    {
        try
        {
            Guid id = await _characterTypeService.CreateCharacterType(characterTypeDto);
            return Ok(new { id, message = "Type créé." });
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue lors de la récupération d'un univers : {ex.Message}" });
        }
    }

    [HttpPut]
    [Authorize(Roles = "Administrateur")]
    public async Task<IActionResult> UpdateCharacterType([FromBody] CharacterTypeDto characterTypeDto)
    {
        try
        {
            await _characterTypeService.UpdateCharacterType(characterTypeDto);
            return Ok(new { message = "Type mis à jour." });
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue lors de la récupération d'un univers : {ex.Message}" });
        }
    }
    [HttpDelete("{id}")]
    [Authorize(Roles = "Administrateur")]
    public async Task<IActionResult> DeleteCharacterType([FromRoute] Guid id)
    {
        try
        {
            await _characterTypeService.DeleteCharacterType(id);
            return Ok(new { message = "Type supprimé." });
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception ex)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue lors de la suppression d'une campagne : {ex.Message}" });
        }
    }
}

