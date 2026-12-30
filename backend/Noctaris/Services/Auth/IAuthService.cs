using Noctaris.DTOs.Auth;
using Noctaris.DTOs.User;

namespace Noctaris.Services.Auth
{
    public interface IAuthService
    {
        Task Register(RegisterDto register, bool english);
        Task<Object> Login(LoginDto login);
        Task<UserDto> GetProfile(Guid userId);
        Task UpdateProfile(Guid userId, UpdateProfileDto dto);
        Task ChangePassword(Guid userId, ChangePasswordDto dto);
        Task ForgotPassword(ForgotPasswordDto dto, bool english);
        Task ResetPassword(ResetPasswordDto dto);
        /// <summary>True while the instance has no account (the first-run page is shown).</summary>
        Task<bool> BootstrapNeeded();
        Task Bootstrap(RegisterByInvitationDto dto, bool english);
        Task<bool> CheckResetToken(string token);
    }
}
