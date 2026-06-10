using AutoMapper;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Noctaris.Data;
using Noctaris.DTOs.Auth;
using Noctaris.DTOs.User;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.RoleRepo;
using Noctaris.Repositories.UserRepo;
using Noctaris.Services.Email;
using System.Security.Claims;
using System.Text;
using System.IdentityModel.Tokens.Jwt;

namespace Noctaris.Services.Auth
{
    public class AuthService : IAuthService
    {
        private readonly IUserRepository _userRepository;
        private readonly IRoleRepository _roleRepository;
        private readonly IConfiguration _config;
        private readonly IMapper _mapper;
        private readonly IEmailService _emailService;
        private readonly NoctarisContext _context;

        public AuthService(IUserRepository userRepository, IRoleRepository roleRepository, IConfiguration config, IMapper mapper, IEmailService emailService, NoctarisContext context)
        {
            _userRepository = userRepository;
            _roleRepository = roleRepository;
            _config = config;
            _mapper = mapper;
            _emailService = emailService;
            _context = context;
        }

        public async Task Register(RegisterDto dto)
        {
            try
            {
                if (await _userRepository.GetByPseudoAsync(dto.Pseudo) != null)
                {
                    throw new AppException("Nom d'utilisateur déjà pris");
                }


                if (await _userRepository.GetByEmailAsync(dto.Email) != null)
                {
                    throw new AppException("Email d'utilisateur déjà pris");
                }


                if (dto.Roles.Count == 0)
                {
                    throw new AppException("Aucun rôles est fourni.");
                }

                var user = new User
                {
                    Pseudo = dto.Pseudo,
                    Email = dto.Email,
                    FirstName = dto.FirstName,
                    LastName = dto.LastName,
                };

                // Hash du mot de passe
                var hasher = new PasswordHasher<User>();
                user.Password = hasher.HashPassword(user, dto.Password);

                // --- Association des rôles ---
                if (dto.Roles != null && dto.Roles.Any())
                {
                    // Récupère les rôles depuis la DB selon les IDs
                    var roleIds = dto.Roles?.Select(r => r.Id).ToList() ?? new List<Guid>();
                    var roles = await _roleRepository.GetAllRolesByIdAsync(roleIds);
                    if (roles.Count > 0)
                    {
                        user.Roles = roles;
                    }
                    else
                    {
                        throw new AppException("Aucun rôles n'a été trouvé.");
                    }
                }
                await _userRepository.AddUserAsync(user);
            }
            catch (AppException)
            {
               
                throw;
            }
            catch (Exception e)
            {
                throw new Exception("Impossible de créer un compte",e);
            }

        }

        public async Task<object> Login(LoginDto dto)
        {
            try
            {
                var user = await _userRepository.GetByPseudoAsync(dto.Pseudo);
                if (user == null)
                {
                    throw new AppException("Pseudo ou mot de passe incorrect");
                }


                var hasher = new PasswordHasher<User>();
                var result = hasher.VerifyHashedPassword(user, user.Password, dto.Password);
                if (result != PasswordVerificationResult.Success)
                {
                    throw new AppException("Pseudo ou mot de passe incorrect");
                }
                   
                // Création de la liste de claims
                var claims = new List<Claim>
                {
                    new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
                    new Claim(ClaimTypes.Name, user.Pseudo),
                    new Claim(ClaimTypes.Email, user.Email ?? "")
                };

                // Ajout d’un claim par rôle (clé ici)
                if (user.Roles != null)
                {
                    foreach (var role in user.Roles)
                    {
                        if (!string.IsNullOrWhiteSpace(role.Name))
                            claims.Add(new Claim(ClaimTypes.Role, role.Name));
                    }
                }

                // Génération du token JWT
                var key = Encoding.ASCII.GetBytes(_config["JwtKey"]);
                var tokenDescriptor = new SecurityTokenDescriptor
                {
                    Subject = new ClaimsIdentity(claims),
                    Issuer = "Noctaris",
                    Audience = "NoctarisAPI",
                    Expires = DateTime.UtcNow.AddHours(8),
                    SigningCredentials = new SigningCredentials(
                        new SymmetricSecurityKey(key),
                        SecurityAlgorithms.HmacSha256Signature
                    )
                };

                var tokenHandler = new System.IdentityModel.Tokens.Jwt.JwtSecurityTokenHandler();
                var token = tokenHandler.CreateToken(tokenDescriptor);
                var tokenString = tokenHandler.WriteToken(token);

                // Mapping de l'entité User vers UserDto
                var userDto = _mapper.Map<UserDto>(user);

                return new
                {
                    message = "Connexion réussie.",
                    token = tokenString,
                    user = userDto
                };

            }
            catch (AppException)
            {

                throw;
            }
            catch (Exception e)
            {
                throw new Exception("Impossible de se connecter", e);
            }
        }

        public async Task<UserDto> GetProfile(Guid userId)
        {
            var user = await _userRepository.GetByIdAsync(userId)
                ?? throw new AppException("Utilisateur introuvable.", 404);
            return _mapper.Map<UserDto>(user);
        }

        public async Task UpdateProfile(Guid userId, UpdateProfileDto dto)
        {
            var user = await _userRepository.GetByIdAsync(userId)
                ?? throw new AppException("Utilisateur introuvable.", 404);

            if (dto.Pseudo != user.Pseudo && await _userRepository.GetByPseudoAsync(dto.Pseudo) != null)
                throw new AppException("Ce pseudo est déjà utilisé.");

            user.Pseudo = dto.Pseudo;
            user.FirstName = dto.FirstName;
            user.LastName = dto.LastName;
            await _userRepository.UpdateUserAsync(user);
        }

        public async Task ChangePassword(Guid userId, ChangePasswordDto dto)
        {
            var user = await _userRepository.GetByIdAsync(userId)
                ?? throw new AppException("Utilisateur introuvable.", 404);

            var hasher = new PasswordHasher<User>();
            var result = hasher.VerifyHashedPassword(user, user.Password, dto.CurrentPassword);
            if (result != PasswordVerificationResult.Success)
                throw new AppException("Mot de passe actuel incorrect.");

            user.Password = hasher.HashPassword(user, dto.NewPassword);
            await _userRepository.UpdateUserAsync(user);
        }

        public async Task ForgotPassword(ForgotPasswordDto dto)
        {
            var user = await _userRepository.GetByEmailAsync(dto.Email);
            // On ne révèle pas si l'email existe ou non
            if (user == null) return;

            // Invalider les anciens tokens
            var oldTokens = await _context.PasswordResetTokens
                .Where(t => t.UserId == user.Id && !t.Used)
                .ToListAsync();
            oldTokens.ForEach(t => t.Used = true);

            var token = new PasswordResetToken
            {
                UserId = user.Id,
                Token = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32)),
                ExpiresAt = DateTime.UtcNow.AddHours(1),
            };
            _context.PasswordResetTokens.Add(token);
            await _context.SaveChangesAsync();

            var frontendUrl = _config["FrontendUrl"] ?? "http://localhost:9000";
            var resetLink = $"{frontendUrl}/reset-password?token={Uri.EscapeDataString(token.Token)}";

            await _emailService.SendAsync(user.Email, user.Pseudo, "Réinitialisation de mot de passe", "ResetPassword", new Dictionary<string, string>{{ "{{pseudo}}", user.Pseudo },{ "{{resetLink}}", resetLink }});
        }

        public async Task ResetPassword(ResetPasswordDto dto)
        {
            // Atomic mark-as-used: prevents race condition where two requests
            // both see !Used before either commits.
            var updated = await _context.PasswordResetTokens
                .Where(t => t.Token == dto.Token && !t.Used && t.ExpiresAt > DateTime.UtcNow)
                .ExecuteUpdateAsync(s => s.SetProperty(t => t.Used, true));

            if (updated == 0)
                throw new AppException("Lien invalide ou expiré.", 400);

            var resetToken = await _context.PasswordResetTokens
                .Include(t => t.User)
                .FirstOrDefaultAsync(t => t.Token == dto.Token);

            if (resetToken?.User == null)
                throw new AppException("Lien invalide ou expiré.", 400);

            var hasher = new PasswordHasher<User>();
            resetToken.User.Password = hasher.HashPassword(resetToken.User, dto.NewPassword);
            await _context.SaveChangesAsync();
        }

        public async Task<string> CreateInvitation(Guid createdById, CreateInvitationDto dto)
        {
            var token = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32));
            var invitation = new Invitation
            {
                Token = token,
                Email = dto.Email,
                AssignedRole = dto.AssignedRole,
                CreatedById = createdById,
                ExpiresAt = DateTime.UtcNow.AddHours(dto.ExpiresInHours),
            };
            _context.Invitations.Add(invitation);
            await _context.SaveChangesAsync();

            var frontendUrl = _config["FrontendUrl"] ?? "http://localhost:9000";
            var inviteLink = $"{frontendUrl}/register?token={Uri.EscapeDataString(token)}";

            if (!string.IsNullOrWhiteSpace(dto.Email))
            {
                await _emailService.SendAsync(dto.Email, dto.Email, "Invitation Noctaris", "Invitation", new Dictionary<string, string>
                    {
                        { "{{inviteLink}}", inviteLink },
                        { "{{expiresInHours}}", dto.ExpiresInHours.ToString() },
                        { "{{prenom}}", "Alexis" }
                    });
            }

            return inviteLink;
        }

        public async Task RegisterByInvitation(RegisterByInvitationDto dto)
        {
            var invitation = await _context.Invitations
                .FirstOrDefaultAsync(i => i.Token == dto.Token && !i.Used);

            if (invitation == null || invitation.ExpiresAt < DateTime.UtcNow)
                throw new AppException("Lien d'invitation invalide ou expiré.", 400);

            if (await _userRepository.GetByPseudoAsync(dto.Pseudo) != null)
                throw new AppException("Ce pseudo est déjà utilisé.");

            var role = await _context.Roles.FirstOrDefaultAsync(r => r.Name == invitation.AssignedRole)
                ?? await _context.Roles.FirstOrDefaultAsync(r => r.Name == "Player")
                ?? throw new AppException("Rôle introuvable.", 500);

            var user = new User
            {
                Pseudo = dto.Pseudo,
                FirstName = dto.FirstName,
                LastName = dto.LastName,
                Email = invitation.Email ?? "",
                Roles = new List<Role> { role },
            };
            var hasher = new PasswordHasher<User>();
            user.Password = hasher.HashPassword(user, dto.Password);

            await _userRepository.AddUserAsync(user);
            invitation.Used = true;
            await _context.SaveChangesAsync();
        }

        public async Task Bootstrap(RegisterByInvitationDto dto)
        {
            await using var tx = await _context.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);
            try
            {
                if (await _context.Users.AnyAsync())
                    throw new AppException("Bootstrap impossible : des utilisateurs existent déjà.", 403);

                var role = await _context.Roles.FirstOrDefaultAsync(r => r.Name == "SuperAdmin")
                    ?? throw new AppException("Rôle SuperAdmin introuvable.", 500);

                if (await _userRepository.GetByPseudoAsync(dto.Pseudo) != null)
                    throw new AppException("Ce pseudo est déjà utilisé.");

                var user = new User
                {
                    Pseudo = dto.Pseudo,
                    FirstName = dto.FirstName,
                    LastName = dto.LastName,
                    Email = "",
                    Roles = new List<Role> { role },
                };
                var hasher = new PasswordHasher<User>();
                user.Password = hasher.HashPassword(user, dto.Password);
                await _userRepository.AddUserAsync(user);
                await tx.CommitAsync();
            }
            catch (AppException) { await tx.RollbackAsync(); throw; }
            catch { await tx.RollbackAsync(); throw new AppException("Bootstrap impossible.", 403); }
        }
    }
}
