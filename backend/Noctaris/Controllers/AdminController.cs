using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.Admin;
using Noctaris.DTOs.Storage;
using Noctaris.Exceptions;
using Noctaris.Services.Admin;
using Noctaris.Services.Storage;

[ApiController]
[Route("api/admin")]
[Authorize(Roles = "SuperAdmin")]
public class AdminController : ControllerBase
{
    private readonly IAdminService _adminService;
    private readonly IInstanceSettingsService _settings;

    private readonly IAccountStorage _storage;

    public AdminController(IAdminService adminService, IInstanceSettingsService settings, IAccountStorage storage)
    {
        _storage = storage;
        _adminService = adminService;
        _settings = settings;
    }

    [HttpGet("settings")]
    public async Task<IActionResult> GetSettings() => Ok(await _settings.GetAsync());

    [HttpPut("settings")]
    public async Task<IActionResult> UpdateSettings([FromBody] UpdateInstanceSettingsDto dto) => Ok(await _settings.UpdateAsync(dto));

    /// <summary>Space taken by every upload, and what is left on the disk.</summary>
    [HttpGet("storage")]
    public async Task<IActionResult> GetStorage() => Ok(await _storage.GetInstanceAsync());

    [HttpGet("users")]
    public async Task<IActionResult> GetAllUsers()
    {
        var users = await _adminService.GetAllUsers();
        return Ok(users);
    }

    [HttpPut("users/{id}")]
    public async Task<IActionResult> UpdateUser(Guid id, [FromBody] AdminUpdateUserDto dto)
    {
        var updated = await _adminService.UpdateUser(CallerId(), id, dto);
        return Ok(updated);
    }

    [HttpPut("users/{id}/storage")]
    public async Task<IActionResult> SetStorageLimit(Guid id, [FromBody] AccountStorageLimitDto dto) =>
        Ok(await _adminService.SetStorageLimit(id, dto.LimitMb));

    [HttpDelete("users/{id}")]
    public async Task<IActionResult> DeleteUser(Guid id)
    {
        await _adminService.DeleteUser(CallerId(), id);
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
        await _adminService.SendPasswordReset(id, Noctaris.Localization.MessageTranslator.WantsEnglish(Request));
        return NoContent();
    }

    private Guid CallerId() =>
        Guid.TryParse(User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value, out var id)
            ? id
            : throw new AppException("Utilisateur non identifié.", 403);

    [HttpPut("invitations/{id}/extend")]
    public async Task<IActionResult> ExtendInvitation(Guid id)
    {
        var dto = await _adminService.ExtendInvitation(id);
        return Ok(dto);
    }
}
