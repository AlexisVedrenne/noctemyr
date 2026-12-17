using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.CharacterNote;
using Noctaris.Exceptions;
using Noctaris.Services.CharacterNote;
using System.Security.Claims;

/// <summary>Notes of a character in a campaign (`?campaignId=` = campaign of the action, absent = origin).</summary>
[ApiController]
[Route("api/character")]
[Authorize]
public class CharacterNoteController : ControllerBase
{
    private readonly ICharacterNoteService _notes;

    public CharacterNoteController(ICharacterNoteService notes)
    {
        _notes = notes;
    }

    private Guid UserId
    {
        get
        {
            var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
            if (string.IsNullOrEmpty(claim)) throw new AppException("Token invalide.", 401);
            return Guid.Parse(claim);
        }
    }

    private string ClientId => Request.Headers["X-Client-Id"].FirstOrDefault() ?? string.Empty;

    [HttpGet("{characterId}/notes")]
    public async Task<IActionResult> GetNotes([FromRoute] Guid characterId, [FromQuery] Guid? campaignId)
        => Ok(await _notes.FetchAsync(characterId, UserId, campaignId));

    [HttpPost("{characterId}/notes")]
    public async Task<IActionResult> CreateNote([FromRoute] Guid characterId, [FromQuery] Guid? campaignId, [FromBody] SaveCharacterNoteDto dto)
    {
        var note = await _notes.CreateAsync(characterId, UserId, campaignId, dto, ClientId);
        return Ok(new { note, message = "Note ajoutée." });
    }

    [HttpPut("notes/{noteId}")]
    public async Task<IActionResult> UpdateNote([FromRoute] Guid noteId, [FromBody] SaveCharacterNoteDto dto)
    {
        var note = await _notes.UpdateAsync(noteId, UserId, dto, ClientId);
        return Ok(new { note, message = "Note enregistrée." });
    }

    [HttpDelete("notes/{noteId}")]
    public async Task<IActionResult> DeleteNote([FromRoute] Guid noteId)
    {
        await _notes.DeleteAsync(noteId, UserId, ClientId);
        return Ok(new { message = "Note supprimée." });
    }
}
