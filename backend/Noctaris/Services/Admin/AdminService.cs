using AutoMapper;
using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.DTOs.Admin;
using Noctaris.DTOs.Auth;
using Noctaris.DTOs.User;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.RoleRepo;
using Noctaris.Repositories.UserRepo;
using Noctaris.Services.Auth;

namespace Noctaris.Services.Admin
{
    public class AdminService : IAdminService
    {
        private readonly IUserRepository _userRepository;
        private readonly IRoleRepository _roleRepository;
        private readonly NoctarisContext _context;
        private readonly IMapper _mapper;
        private readonly IAuthService _authService;

        public AdminService(IUserRepository userRepository, IRoleRepository roleRepository, NoctarisContext context, IMapper mapper, IAuthService authService)
        {
            _userRepository = userRepository;
            _roleRepository = roleRepository;
            _context = context;
            _mapper = mapper;
            _authService = authService;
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

            if (!string.IsNullOrWhiteSpace(dto.Pseudo) && dto.Pseudo != user.Pseudo)
            {
                var existing = await _userRepository.GetByPseudoAsync(dto.Pseudo);
                if (existing != null)
                    throw new AppException("Ce pseudo est déjà utilisé.", 409);
                user.Pseudo = dto.Pseudo.Trim();
            }

            if (!string.IsNullOrWhiteSpace(dto.Email) && dto.Email != user.Email)
            {
                var existing = await _userRepository.GetByEmailAsync(dto.Email);
                if (existing != null)
                    throw new AppException("Cet email est déjà utilisé.", 409);
                user.Email = dto.Email.Trim().ToLowerInvariant();
            }

            if (!string.IsNullOrWhiteSpace(dto.FirstName))
                user.FirstName = dto.FirstName.Trim();

            if (!string.IsNullOrWhiteSpace(dto.LastName))
                user.LastName = dto.LastName.Trim();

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

        public async Task<AdminInvitationDto> ExtendInvitation(Guid invitationId)
        {
            var invitation = await _context.Invitations
                .Include(i => i.CreatedBy)
                .FirstOrDefaultAsync(i => i.Id == invitationId)
                ?? throw new AppException("Invitation introuvable.", 404);

            if (invitation.Used)
                throw new AppException("Impossible de prolonger une invitation déjà utilisée.", 400);

            invitation.ExpiresAt = DateTime.UtcNow.AddDays(7);
            await _context.SaveChangesAsync();

            return new AdminInvitationDto
            {
                Id = invitation.Id,
                Email = invitation.Email,
                AssignedRole = invitation.AssignedRole,
                Used = invitation.Used,
                ExpiresAt = invitation.ExpiresAt,
                CreatedAt = invitation.CreatedAt,
                CreatedByPseudo = invitation.CreatedBy?.Pseudo ?? "inconnu"
            };
        }

        public async Task SendPasswordReset(Guid userId)
        {
            var user = await _userRepository.GetByIdAsync(userId)
                ?? throw new AppException("Utilisateur introuvable.", 404);

            await _authService.ForgotPassword(new ForgotPasswordDto { Email = user.Email });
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
