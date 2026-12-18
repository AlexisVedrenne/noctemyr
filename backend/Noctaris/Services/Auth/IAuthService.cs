using Noctaris.DTOs.Auth;
using Noctaris.DTOs.User;

namespace Noctaris.Services.Auth
{
    public interface IAuthService
    {
        Task Register(RegisterDto register);
        Task<Object> Login(LoginDto login);
        Task<UserDto> GetProfile(Guid userId);
        Task UpdateProfile(Guid userId, UpdateProfileDto dto);
        Task ChangePassword(Guid userId, ChangePasswordDto dto);
        Task ForgotPassword(ForgotPasswordDto dto);
        Task ResetPassword(ResetPasswordDto dto);
        Task<InvitationCreatedDto> CreateInvitation(Guid createdById, CreateInvitationDto dto);
        Task RegisterByInvitation(RegisterByInvitationDto dto);
        /// <summary>True while the instance has no account (the first-run page is shown).</summary>
        Task<bool> BootstrapNeeded();
        Task Bootstrap(RegisterByInvitationDto dto);
        Task<InvitationCheckDto> CheckInvitation(string token);
        Task<bool> CheckResetToken(string token);
    }
}
