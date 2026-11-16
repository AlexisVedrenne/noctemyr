using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.Admin;
using Noctaris.Exceptions;
using Noctaris.Services.Admin;

[ApiController]
[Route("api/admin")]
[Authorize(Roles = "SuperAdmin")]
public class AdminController : ControllerBase
{
    private readonly IAdminService _adminService;

    public AdminController(IAdminService adminService)
    {
        _adminService = adminService;
    }

    [HttpGet("users")]
    public async Task<IActionResult> GetAllUsers()
    {
        var users = await _adminService.GetAllUsers();
        return Ok(users);
    }

    [HttpPut("users/{id}")]
    public async Task<IActionResult> UpdateUser(Guid id, [FromBody] AdminUpdateUserDto dto)
    {
        var updated = await _adminService.UpdateUser(id, dto);
        return Ok(updated);
    }

    [HttpDelete("users/{id}")]
    public async Task<IActionResult> DeleteUser(Guid id)
    {
        var callerIdClaim = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        if (Guid.TryParse(callerIdClaim, out var callerId) && callerId == id)
            return BadRequest(new { message = "Impossible de supprimer son propre compte." });

        await _adminService.DeleteUser(id);
        return NoContent();
    }

    [HttpGet("invitations")]
    public async Task<IActionResult> GetAllInvitations()
    {
        var invitations = await _adminService.GetAllInvitations();
        return Ok(invitations);
    }

    [HttpDelete("invitations/{id}")]
    public async Task<IActionResult> RevokeInvitation(Guid id)
    {
        await _adminService.RevokeInvitation(id);
        return NoContent();
    }

    [HttpPost("users/{id}/send-reset")]
    public async Task<IActionResult> SendPasswordReset(Guid id)
    {
        await _adminService.SendPasswordReset(id);
        return NoContent();
    }

    [HttpPut("invitations/{id}/extend")]
    public async Task<IActionResult> ExtendInvitation(Guid id)
    {
        var dto = await _adminService.ExtendInvitation(id);
        return Ok(dto);
    }
}
