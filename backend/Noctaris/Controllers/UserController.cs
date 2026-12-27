using Noctaris.Services.Demo;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.User;
using Noctaris.Exceptions;
using Noctaris.Services.Auth;
using System.Security.Claims;

[ApiController]
[Route("api/user")]
[Authorize]
public class UserController : ControllerBase
{
    private readonly IAuthService _authService;

    public UserController(IAuthService authService)
    {
        _authService = authService;
    }

    [HttpGet("profile")]
    public async Task<IActionResult> GetProfile()
    {
        var userId = GetUserId();
        var profile = await _authService.GetProfile(userId);
        return Ok(profile);
    }

    [HttpPut("profile")]
    [NotInDemo]
    public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileDto dto)
    {
        var userId = GetUserId();
        await _authService.UpdateProfile(userId, dto);
        return Ok(new { message = "Profil mis à jour." });
    }

    [HttpPut("password")]
    [NotInDemo]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordDto dto)
    {
        var userId = GetUserId();
        await _authService.ChangePassword(userId, dto);
        return Ok(new { message = "Mot de passe modifié." });
    }

    private Guid GetUserId()
    {
        var claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!Guid.TryParse(claim, out var id))
            throw new AppException("Utilisateur non authentifié.", 401);
        return id;
    }
}
