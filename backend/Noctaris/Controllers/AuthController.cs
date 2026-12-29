using Noctaris.Services.Demo;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Noctaris.DTOs.Auth;
using Noctaris.Exceptions;
using Noctaris.Localization;
using Noctaris.Services.Auth;
using Noctaris.Services.Email;


[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly IAuthService _authService;
    private readonly IAccountInvitationService _invitations;

    public AuthController(IAuthService authService, IAccountInvitationService invitations)
    {
        _authService = authService;
        _invitations = invitations;
    }

    [HttpPost("register")]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<IActionResult> Register([FromBody] RegisterDto dto)
    {
        await _authService.Register(dto, MessageTranslator.WantsEnglish(Request));

        return Ok(new { message = "Utilisateur créé avec succès." });
    }

    [EnableRateLimiting("auth-login")]
    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginDto dto)
    {
        var response = await _authService.Login(dto);

        return Ok(response);
    }
    [HttpPost("token")]
    [Authorize]
    public async Task<IActionResult> VerifyToken()
    {
        return Ok(new {isValid = true});
    }

    [HttpPost("invitation")]
    [Authorize(Roles = "SuperAdmin")]
    public async Task<IActionResult> CreateInvitation([FromBody] CreateInvitationDto dto)
    {
        var userIdClaim = User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;
        if (!Guid.TryParse(userIdClaim, out var userId))
            throw new AppException("Utilisateur non identifié.", 403);

        return Ok(await _invitations.CreateAsync(userId, dto, MessageTranslator.WantsEnglish(Request)));
    }

    /// <summary>Lets the sign-up page say up front that a link is invalid or expired.</summary>
    [HttpGet("invitation/check")]
    public async Task<IActionResult> CheckInvitation([FromQuery] string token)
        => Ok(await _invitations.CheckAsync(token));

    [HttpGet("reset-password/check")]
    public async Task<IActionResult> CheckResetToken([FromQuery] string token)
        => Ok(new { valid = await _authService.CheckResetToken(token) });

    [HttpPost("register/invitation")]
    [NotInDemo]
    public async Task<IActionResult> RegisterByInvitation([FromBody] RegisterByInvitationDto dto)
    {
        await _invitations.RegisterAsync(dto, MessageTranslator.WantsEnglish(Request));
        return Ok(new { message = "Compte créé avec succès. Vous pouvez vous connecter." });
    }

    /// <summary>Whether visitors may ask for an account (the sign-in page shows the link).</summary>
    [HttpGet("signup/status")]
    public async Task<IActionResult> SignupStatus()
        => Ok(new { open = await _invitations.IsSignupOpenAsync() });

    [EnableRateLimiting("auth-signup")]
    [HttpPost("signup")]
    [NotInDemo]
    public async Task<IActionResult> RequestSignup([FromBody] SignupRequestDto dto)
    {
        await _invitations.RequestSignupAsync(dto, MessageTranslator.WantsEnglish(Request));
        return Ok(new { message = "Un mail vient de partir vers cette adresse : ouvrez son lien pour continuer." });
    }

    [EnableRateLimiting("auth-forgot-password")]
    [HttpPost("forgot-password")]
    [NotInDemo]
    public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordDto dto)
    {
        await _authService.ForgotPassword(dto, MessageTranslator.WantsEnglish(Request));
        return Ok(new { message = "Si cet email existe, un lien de réinitialisation a été envoyé." });
    }

    [HttpPost("reset-password")]
    [NotInDemo]
    public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordDto dto)
    {
        await _authService.ResetPassword(dto);
        return Ok(new { message = "Mot de passe réinitialisé avec succès." });
    }

    /// <summary>Whether the instance still needs its first account (first-run page).</summary>
    [HttpGet("bootstrap/status")]
    public async Task<IActionResult> BootstrapStatus()
        => Ok(new { needed = await _authService.BootstrapNeeded() });

    [EnableRateLimiting("auth-bootstrap")]
    [HttpPost("bootstrap")]
    public async Task<IActionResult> Bootstrap([FromBody] RegisterByInvitationDto dto)
    {
        await _authService.Bootstrap(dto, MessageTranslator.WantsEnglish(Request));
        return Ok(new { message = "Premier compte SuperAdmin créé avec succès." });
    }

}
