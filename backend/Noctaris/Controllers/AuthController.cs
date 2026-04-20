using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.Auth;
using Noctaris.Exceptions;
using Noctaris.Services.Auth;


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
    [Authorize(Roles = "Administrateur")]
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

}
