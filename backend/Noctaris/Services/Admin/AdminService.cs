using Noctaris.DTOs.Admin;
using Noctaris.DTOs.Auth;
using Noctaris.DTOs.User;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.InvitationRepo;
using Noctaris.Repositories.MediaRepo;
using Noctaris.Repositories.RoleRepo;
using Noctaris.Repositories.UserRepo;
using Noctaris.Services.Access;
using Noctaris.Services.Auth;
using Noctaris.Services.MediaService;
using Noctaris.Services.Realtime;
using Noctaris.Services.Storage;

namespace Noctaris.Services.Admin
{
    public class AdminService : IAdminService
    {
        private readonly IUserRepository _userRepository;
        private readonly IRoleRepository _roleRepository;
        private readonly IInvitationRepository _invitationRepository;
        private readonly IAuthService _authService;
        private readonly IUserStatusCache _userStatus;
        private readonly IRealtimeNotifier _realtime;
        private readonly IStorageRepository _storage;
        private readonly IMediaCleanup _mediaCleanup;

        public AdminService(IUserRepository userRepository, IRoleRepository roleRepository, IInvitationRepository invitationRepository, IAuthService authService, IUserStatusCache userStatus, IRealtimeNotifier realtime, IStorageRepository storage, IMediaCleanup mediaCleanup)
        {
            _storage = storage;
            _mediaCleanup = mediaCleanup;
            _realtime = realtime;
            _userStatus = userStatus;
            _userRepository = userRepository;
            _roleRepository = roleRepository;
            _invitationRepository = invitationRepository;
            _authService = authService;
        }

        public async Task<ICollection<AdminUserDto>> GetAllUsers()
        {
            var users = await _userRepository.GetAllAsync();
            var counts = await _userRepository.GetOwnershipCountsAsync();
            var used = await _storage.GetUsageByAccountAsync();
            return users.Select(u => MapToAdminUserDto(u, used.GetValueOrDefault(u.Id), counts.GetValueOrDefault(u.Id))).ToList();
        }

        public async Task<AdminUserDto> UpdateUser(Guid callerId, Guid userId, AdminUpdateUserDto dto)
        {
            var user = await _userRepository.GetByIdAsync(userId)
                ?? throw new AppException("Utilisateur introuvable.", 404);

            // One role per account, as an invitation assigns it.
            var roleIds = (dto.RoleIds ?? []).Distinct().ToList();
            if (roleIds.Count != 1)
                throw new AppException("Choisissez un seul rôle.", 400);
            var roles = await _roleRepository.GetAllRolesByIdAsync(roleIds);
            if (roles.Count != 1)
                throw new AppException("Rôle inconnu.", 400);

            // Every caller is a super admin: refusing self lock-out also keeps at least one.
            if (userId == callerId)
            {
                if (!dto.IsEnabled)
                    throw new AppException("Vous ne pouvez pas désactiver votre propre compte.", 400);
                if (roles.First().Name != "SuperAdmin")
                    throw new AppException("Vous ne pouvez pas retirer votre propre rôle de super-administrateur.", 400);
            }

            var pseudo = dto.Pseudo?.Trim() ?? string.Empty;
            if (pseudo.Length == 0)
                throw new AppException("Le pseudo est obligatoire.", 400);
            if (pseudo != user.Pseudo)
            {
                var existing = await _userRepository.GetByPseudoAsync(pseudo);
                if (existing != null && existing.Id != user.Id)
                    throw new AppException("Ce pseudo est déjà utilisé.", 409);
                user.Pseudo = pseudo;
            }

            // Blank email = unchanged: an address is needed for password resets.
            var email = dto.Email?.Trim().ToLowerInvariant() ?? string.Empty;
            if (email.Length > 0 && email != user.Email)
            {
                var existing = await _userRepository.GetByEmailAsync(email);
                if (existing != null && existing.Id != user.Id)
                    throw new AppException("Cet email est déjà utilisé.", 409);
                user.Email = email;
            }

            // First and last names are optional: blank clears them.
            user.FirstName = dto.FirstName?.Trim() ?? string.Empty;
            user.LastName = dto.LastName?.Trim() ?? string.Empty;

            user.Roles = roles;
            user.IsEnabled = dto.IsEnabled;

            await _userRepository.UpdateUserAsync(user);
            _userStatus.Invalidate(user.Id);
            if (!user.IsEnabled)
                await _realtime.DisconnectUserAsync(user.Id.ToString());
            return await ToDtoAsync(user);
        }

        public async Task<AdminUserDto> SetStorageLimit(Guid userId, int? limitMb)
        {
            var user = await _userRepository.GetByIdAsync(userId)
                ?? throw new AppException("Utilisateur introuvable.", 404);
            if (limitMb is int mb && !StorageSize.IsValidLimit(mb))
                throw new AppException("Limite d'espace invalide.", 400);
            user.StorageLimitMb = limitMb;
            await _userRepository.UpdateUserAsync(user);
            return await ToDtoAsync(user);
        }

        private async Task<AdminUserDto> ToDtoAsync(User user)
        {
            var counts = await _userRepository.GetOwnershipCountsAsync(user.Id);
            var (used, _) = await _storage.GetUsageAsync(user.Id);
            return MapToAdminUserDto(user, used, counts.GetValueOrDefault(user.Id));
        }

        public async Task DeleteUser(Guid callerId, Guid userId)
        {
            if (userId == callerId)
                throw new AppException("Impossible de supprimer son propre compte.", 400);

            var user = await _userRepository.GetByIdAsync(userId)
                ?? throw new AppException("Utilisateur introuvable.", 404);

            await _mediaCleanup.DeleteAccountAsync(user);
            _userStatus.Invalidate(userId);
            await _realtime.DisconnectUserAsync(userId.ToString());
        }

        public async Task<ICollection<AdminInvitationDto>> GetAllInvitations()
        {
            var invitations = await _invitationRepository.FetchAllAsync();
            return invitations.Select(MapToAdminInvitationDto).ToList();
        }

        public async Task RevokeInvitation(Guid invitationId)
        {
            var invitation = await _invitationRepository.FetchByIdAsync(invitationId)
                ?? throw new AppException("Invitation introuvable.", 404);

            if (invitation.Used)
                throw new AppException("Impossible de révoquer une invitation déjà utilisée.", 400);

            await _invitationRepository.DeleteAsync(invitation);
        }

        public async Task<AdminInvitationDto> ExtendInvitation(Guid invitationId)
        {
            var invitation = await _invitationRepository.FetchByIdAsync(invitationId)
                ?? throw new AppException("Invitation introuvable.", 404);

            if (invitation.Used)
                throw new AppException("Impossible de prolonger une invitation déjà utilisée.", 400);

            // Seven more days from whichever is later: never shortens an active invitation.
            var from = invitation.ExpiresAt > DateTime.UtcNow ? invitation.ExpiresAt : DateTime.UtcNow;
            invitation.ExpiresAt = from.AddDays(7);
            await _invitationRepository.UpdateAsync(invitation);

            return MapToAdminInvitationDto(invitation);
        }

        public async Task SendPasswordReset(Guid userId, bool english)
        {
            var user = await _userRepository.GetByIdAsync(userId)
                ?? throw new AppException("Utilisateur introuvable.", 404);

            if (string.IsNullOrWhiteSpace(user.Email))
                throw new AppException("Ce compte n'a pas d'adresse email : ajoutez-en une avant d'envoyer un lien.", 400);

            await _authService.ForgotPassword(new ForgotPasswordDto { Email = user.Email }, english);
        }

        private static AdminInvitationDto MapToAdminInvitationDto(Invitation invitation) => new()
        {
            Id = invitation.Id,
            Email = invitation.Email,
            AssignedRole = invitation.AssignedRole,
            Used = invitation.Used,
            // Admin only (SuperAdmin endpoint): lets the list copy the link again until it is used.
            Token = invitation.Used ? null : invitation.Token,
            ExpiresAt = invitation.ExpiresAt,
            CreatedAt = invitation.CreatedAt,
            CreatedByPseudo = invitation.CreatedBy?.Pseudo ?? "inconnu"
        };

        private static AdminUserDto MapToAdminUserDto(User user, long usedBytes, UserOwnershipCounts? counts) => new()
        {
            StorageUsedBytes = usedBytes,
            StorageLimitMb = user.StorageLimitMb,
            OwnedWorlds = counts?.Worlds ?? 0,
            OwnedCampaigns = counts?.Campaigns ?? 0,
            OtherPlayersCharacters = counts?.OtherPlayersCharacters ?? 0,
            Id = user.Id,
            Pseudo = user.Pseudo,
            FirstName = user.FirstName,
            LastName = user.LastName,
            Email = user.Email,
            IsEnabled = user.IsEnabled,
            // Never signed in = default value in base: sent as null.
            LastLogin = user.LastLogin == default ? null : DateTime.SpecifyKind(user.LastLogin, DateTimeKind.Utc),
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
