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
        var result = await _characterTypeService.FetchAll();
        return Ok(result);
    }

    [HttpGet("{id}")]
    [Authorize]
    public async Task<IActionResult> GetCharacterType([FromRoute] Guid id)
    {
        CharacterTypeDto characterTypeDto = await _characterTypeService.FetchCharacterTypeById(id);
        return Ok(characterTypeDto);
    }

    [HttpPost]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<IActionResult> CreateCharacterType([FromBody] CharacterTypeDto characterTypeDto)
    {
        Guid id = await _characterTypeService.CreateCharacterType(characterTypeDto);
        return Ok(new { id, message = "Type créé." });
    }

    [HttpPut]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<IActionResult> UpdateCharacterType([FromBody] CharacterTypeDto characterTypeDto)
    {
        await _characterTypeService.UpdateCharacterType(characterTypeDto);
        return Ok(new { message = "Type mis à jour." });
    }
    [HttpDelete("{id}")]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<IActionResult> DeleteCharacterType([FromRoute] Guid id)
    {
        await _characterTypeService.DeleteCharacterType(id);
        return Ok(new { message = "Type supprimé." });
    }
}

