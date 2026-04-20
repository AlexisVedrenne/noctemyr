using AutoMapper;
using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.DTOs.Admin;
using Noctaris.DTOs.User;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.RoleRepo;
using Noctaris.Repositories.UserRepo;

namespace Noctaris.Services.Admin
{
    public class AdminService : IAdminService
    {
        private readonly IUserRepository _userRepository;
        private readonly IRoleRepository _roleRepository;
        private readonly NoctarisContext _context;
        private readonly IMapper _mapper;

        public AdminService(IUserRepository userRepository, IRoleRepository roleRepository, NoctarisContext context, IMapper mapper)
        {
            _userRepository = userRepository;
            _roleRepository = roleRepository;
            _context = context;
            _mapper = mapper;
        }

        public async Task<ICollection<AdminUserDto>> GetAllUsers()
        {
            var users = await _userRepository.GetAllAsync();
            return users.Select(u => MapToAdminUserDto(u)).ToList();
        }

        public async Task<AdminUserDto> UpdateUser(Guid userId, AdminUpdateUserDto dto)
        {
            var user = await _userRepository.GetByIdAsync(userId)
                ?? throw new AppException("Utilisateur introuvable.", 404);

            var roles = await _roleRepository.GetAllRolesByIdAsync(dto.RoleIds);
            if (roles.Count == 0)
                throw new AppException("Aucun rôle valide fourni.", 400);

            user.Roles = roles;
            user.IsEnabled = dto.IsEnabled;

            await _userRepository.UpdateUserAsync(user);
            return MapToAdminUserDto(user);
        }

        public async Task DeleteUser(Guid userId)
        {
            var user = await _userRepository.GetByIdAsync(userId)
                ?? throw new AppException("Utilisateur introuvable.", 404);

            await _userRepository.DeleteUserAsync(user);
        }

        public async Task<ICollection<AdminInvitationDto>> GetAllInvitations()
        {
            var invitations = await _context.Invitations
                .Include(i => i.CreatedBy)
                .OrderByDescending(i => i.CreatedAt)
                .ToListAsync();

            return invitations.Select(i => new AdminInvitationDto
            {
                Id = i.Id,
                Email = i.Email,
                AssignedRole = i.AssignedRole,
                Used = i.Used,
                ExpiresAt = i.ExpiresAt,
                CreatedAt = i.CreatedAt,
                CreatedByPseudo = i.CreatedBy?.Pseudo ?? "inconnu"
            }).ToList();
        }

        public async Task RevokeInvitation(Guid invitationId)
        {
            var invitation = await _context.Invitations.FindAsync(invitationId)
                ?? throw new AppException("Invitation introuvable.", 404);

            if (invitation.Used)
                throw new AppException("Impossible de révoquer une invitation déjà utilisée.", 400);

            _context.Invitations.Remove(invitation);
            await _context.SaveChangesAsync();
        }

        private static AdminUserDto MapToAdminUserDto(User user) => new()
        {
            Id = user.Id,
            Pseudo = user.Pseudo,
            FirstName = user.FirstName,
            LastName = user.LastName,
            Email = user.Email,
            IsEnabled = user.IsEnabled,
            LastLogin = user.LastLogin,
            CreatedAt = user.CreatedAt,
            Roles = user.Roles?.Select(r => new RoleDto
            {
                Id = r.Id,
                Name = r.Name,
                Description = r.Description ?? string.Empty
            }).ToList() ?? []
        };
    }
}
