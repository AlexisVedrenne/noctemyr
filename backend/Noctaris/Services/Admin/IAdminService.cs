using Noctaris.DTOs.Admin;

namespace Noctaris.Services.Admin
{
    public interface IAdminService
    {
        Task<ICollection<AdminUserDto>> GetAllUsers();
        Task<AdminUserDto> UpdateUser(Guid callerId, Guid userId, AdminUpdateUserDto dto);
        Task DeleteUser(Guid callerId, Guid userId);
        Task<ICollection<AdminInvitationDto>> GetAllInvitations();
        Task RevokeInvitation(Guid invitationId);
        Task<AdminInvitationDto> ExtendInvitation(Guid invitationId);
        Task SendPasswordReset(Guid userId);
    }
}
