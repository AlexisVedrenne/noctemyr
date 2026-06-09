using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Noctaris.DTOs.Auth;
using Noctaris.Exceptions;
using Noctaris.Services.Auth;
using Noctaris.Services.Email;


[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly IAuthService _authService;

    public AuthController(IAuthService authService)
    {
        _authService = authService;
    }

    [HttpPost("register")]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<IActionResult> Register([FromBody] RegisterDto dto)
    {
        try
        {
            await _authService.Register(dto);

            return Ok(new { message = "Utilisateur créé avec succès." });
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception e)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue lors de la création de l'utilisateur : {e.Message}" });
        }
    }

    [EnableRateLimiting("auth-login")]
    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginDto dto)
    {
        try
        {
            var response = await _authService.Login(dto);

            return Ok(response);
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception e)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue lors de la connexion : {e.Message}" });
        }
    }
    [HttpPost("token")]
    [Authorize]
    public async Task<IActionResult> VerifyToken()
    {
        try
        {
            return Ok(new {isValid = true});
        }
        catch (AppException ex)
        {
            return StatusCode(ex.StatusCode, new { message = ex.Message });
        }
        catch (Exception e)
        {
            return StatusCode(500, new { message = $"Une erreur est survenue lors de la connexion : {e.Message}" });
        }
    }

    [HttpPost("invitation")]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<IActionResult> CreateInvitation([FromBody] CreateInvitationDto dto)
    {
        try
        {
            var userIdClaim = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
            if (!Guid.TryParse(userIdClaim, out var userId))
                return Unauthorized();

            var link = await _authService.CreateInvitation(userId, dto);
            return Ok(new { link });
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

    [HttpPost("register/invitation")]
    public async Task<IActionResult> RegisterByInvitation([FromBody] RegisterByInvitationDto dto)
    {
        try
        {
            await _authService.RegisterByInvitation(dto);
            return Ok(new { message = "Compte créé avec succès. Vous pouvez vous connecter." });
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

    [EnableRateLimiting("auth-forgot-password")]
    [HttpPost("forgot-password")]
    public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordDto dto)
    {
        try
        {
            await _authService.ForgotPassword(dto);
            return Ok(new { message = "Si cet email existe, un lien de réinitialisation a été envoyé." });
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

    [HttpPost("reset-password")]
    public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordDto dto)
    {
        try
        {
            await _authService.ResetPassword(dto);
            return Ok(new { message = "Mot de passe réinitialisé avec succès." });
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

    [EnableRateLimiting("auth-bootstrap")]
    [HttpPost("bootstrap")]
    public async Task<IActionResult> Bootstrap([FromBody] RegisterByInvitationDto dto)
    {
        try
        {
            await _authService.Bootstrap(dto);
            return Ok(new { message = "Premier compte SuperAdmin créé avec succès." });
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

}
