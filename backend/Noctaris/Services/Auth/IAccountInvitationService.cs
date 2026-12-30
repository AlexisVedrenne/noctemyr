using Noctaris.DTOs.Auth;

namespace Noctaris.Services.Auth
{
    public interface IAccountInvitationService
    {
        /// <summary><paramref name="english"/>: language of the mail, if there is one to send.</summary>
        Task<InvitationCreatedDto> CreateAsync(Guid createdById, CreateInvitationDto dto, bool english);
        /// <summary>Creates the account of a link, whoever asked for it.</summary>
        /// <summary><paramref name="english"/>: language of the names the account starts with.</summary>
        Task RegisterAsync(RegisterByInvitationDto dto, bool english);
        Task<InvitationCheckDto> CheckAsync(string token);

        Task<bool> IsSignupOpenAsync();
        /// <summary>Open registration: sends the sign-up link to the address (or "you already have an account").</summary>
        Task RequestSignupAsync(SignupRequestDto dto, bool english);
    }
}
