using Noctaris.Mappers;
using Microsoft.AspNetCore.Identity;
using Microsoft.IdentityModel.Tokens;
using Noctaris.DTOs.Auth;
using Noctaris.DTOs.User;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.InvitationRepo;
using Noctaris.Repositories.PasswordResetRepo;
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
        private readonly IEmailService _emailService;
        private readonly IInvitationRepository _invitationRepository;
        private readonly IPasswordResetRepository _passwordResetRepository;
        private readonly ILogger<AuthService> _logger;
        private readonly IBootstrapToken _bootstrapToken;

        private static readonly string[] InvitableRoles = ["SuperAdmin", "Admin", "Player"];

        public AuthService(IUserRepository userRepository, IRoleRepository roleRepository, IConfiguration config, IEmailService emailService,
            IInvitationRepository invitationRepository, IPasswordResetRepository passwordResetRepository, ILogger<AuthService> logger,
            IBootstrapToken bootstrapToken)
        {
            _bootstrapToken = bootstrapToken;
            _logger = logger;
            _userRepository = userRepository;
            _roleRepository = roleRepository;
            _config = config;
            _emailService = emailService;
            _invitationRepository = invitationRepository;
            _passwordResetRepository = passwordResetRepository;
        }

        public async Task Register(RegisterDto dto)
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
                Email = dto.Email.Trim().ToLowerInvariant(),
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

        public async Task<object> Login(LoginDto dto)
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

            // Checked after the password so the account state is not revealed to a guesser.
            if (!user.IsEnabled)
                throw new AppException("Ce compte est désactivé. Contactez l'administrateur.", 403);

            await _userRepository.SetLastLoginAsync(user.Id, DateTime.UtcNow);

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
            var userDto = user.ToUserDto();

            return new
            {
                message = "Connexion réussie.",
                token = tokenString,
                user = userDto
            };
        }

        public async Task<UserDto> GetProfile(Guid userId)
        {
            var user = await _userRepository.GetByIdAsync(userId)
                ?? throw new AppException("Utilisateur introuvable.", 404);
            return user.ToUserDto();
        }

        public async Task UpdateProfile(Guid userId, UpdateProfileDto dto)
        {
            var user = await _userRepository.GetByIdAsync(userId)
                ?? throw new AppException("Utilisateur introuvable.", 404);

            if (dto.Pseudo != user.Pseudo && await _userRepository.GetByPseudoAsync(dto.Pseudo) != null)
                throw new AppException("Ce pseudo est déjà utilisé.");

            if (dto.Email != null)
            {
                var email = dto.Email.Trim().ToLowerInvariant();
                if (email.Length == 0)
                    throw new AppException("Email requis.", 400);
                if (!string.Equals(email, user.Email, StringComparison.OrdinalIgnoreCase)
                    && await _userRepository.GetByEmailAsync(email) != null)
                    throw new AppException("Cet email est déjà utilisé.", 400);
                user.Email = email;
            }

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
            // Accounts without an email store "": never match them on a blank address.
            if (string.IsNullOrWhiteSpace(dto.Email)) return;

            var user = await _userRepository.GetByEmailAsync(dto.Email);
            // On ne révèle pas si l'email existe ou non
            if (user == null) return;

            // Invalide les anciens tokens et enregistre le nouveau
            var token = new PasswordResetToken
            {
                UserId = user.Id,
                Token = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32)),
                ExpiresAt = DateTime.UtcNow.AddHours(1),
            };
            await _passwordResetRepository.ReplaceTokenAsync(token);

            var resetLink = $"{FrontendUrl()}/reset-password?token={Uri.EscapeDataString(token.Token)}";

            // Self-hosting without mail: the instance's admin finds the link in the logs and passes it on.
            if (!_emailService.IsConfigured)
            {
                _logger.LogWarning("Password reset asked for {Email}, but no SMTP server is configured. Link (valid 1 hour): {Link}", user.Email, resetLink);
                return;
            }

            await _emailService.SendAsync(user.Email, user.Pseudo, "Réinitialisation de mot de passe", "ResetPassword", new Dictionary<string, string>{{ "{{pseudo}}", user.Pseudo },{ "{{resetLink}}", resetLink }});
        }

        public async Task ResetPassword(ResetPasswordDto dto)
        {
            // Atomic mark-as-used (see ConsumeTokenAsync): two requests cannot both pass.
            var user = await _passwordResetRepository.ConsumeTokenAsync(dto.Token)
                ?? throw new AppException("Lien invalide ou expiré.", 400);

            var hasher = new PasswordHasher<User>();
            user.Password = hasher.HashPassword(user, dto.NewPassword);
            await _userRepository.UpdateUserAsync(user);
        }

        public async Task<InvitationCreatedDto> CreateInvitation(Guid createdById, CreateInvitationDto dto)
        {
            if (!InvitableRoles.Contains(dto.AssignedRole))
                throw new AppException("Rôle inconnu.", 400);
            if (dto.ExpiresInHours < 1 || dto.ExpiresInHours > 24 * 30)
                throw new AppException("La durée doit être comprise entre 1 heure et 30 jours.", 400);

            string? email = null;
            if (!string.IsNullOrWhiteSpace(dto.Email))
            {
                email = dto.Email.Trim().ToLowerInvariant();
                if (!System.Net.Mail.MailAddress.TryCreate(email, out var parsed) || parsed.Address != email || !email.Contains('.'))
                    throw new AppException("Adresse email invalide.", 400);
                if (await _userRepository.GetByEmailAsync(email) != null)
                    throw new AppException("Un compte utilise déjà cette adresse email.", 409);
            }

            var token = Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32));
            var invitation = new Invitation
            {
                Token = token,
                Email = email,
                AssignedRole = dto.AssignedRole,
                CreatedById = createdById,
                ExpiresAt = DateTime.UtcNow.AddHours(dto.ExpiresInHours),
            };
            await _invitationRepository.CreateAsync(invitation);

            var inviteLink = $"{FrontendUrl()}/register?token={Uri.EscapeDataString(token)}";

            // The invitation exists either way: a mail that cannot leave must not look like a failed creation
            // (the admin would retry and create duplicates). The admin gets the link to pass on.
            var emailSent = false;
            if (email != null)
            {
                try
                {
                    await _emailService.SendAsync(email, email, "Invitation Noctaris", "Invitation", new Dictionary<string, string>
                        {
                            { "{{inviteLink}}", inviteLink },
                            { "{{expiresInHours}}", dto.ExpiresInHours.ToString() },
                        });
                    emailSent = true;
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "Invitation {InvitationId}: email to the invitee could not be sent", invitation.Id);
                }
            }

            return new InvitationCreatedDto { Token = token, Link = inviteLink, EmailSent = emailSent };
        }

        // Hash-mode router: links must go through "/#". The setting carries it (appsettings, docker-compose).
        private string FrontendUrl() => _config["FrontendUrl"] ?? "http://localhost:9000/#";

        public async Task RegisterByInvitation(RegisterByInvitationDto dto)
        {
            var invitation = await _invitationRepository.FetchUnusedByTokenAsync(dto.Token);

            if (invitation == null || invitation.ExpiresAt < DateTime.UtcNow)
                throw new AppException("Lien d'invitation invalide ou expiré.", 400);

            if (await _userRepository.GetByPseudoAsync(dto.Pseudo) != null)
                throw new AppException("Ce pseudo est déjà utilisé.");

            // Without an email the account could never reset its password: ask for one when the invitation has none.
            var email = invitation.Email;
            // An address taken since the invitation was sent must not give two accounts the same email.
            if (!string.IsNullOrWhiteSpace(email) && await _userRepository.GetByEmailAsync(email) != null)
                throw new AppException("Un compte utilise déjà l'adresse email de cette invitation. Demandez une nouvelle invitation.", 400);
            if (string.IsNullOrWhiteSpace(email))
            {
                email = dto.Email?.Trim().ToLowerInvariant();
                if (string.IsNullOrWhiteSpace(email))
                    throw new AppException("Email requis.", 400);
                if (await _userRepository.GetByEmailAsync(email) != null)
                    throw new AppException("Cet email est déjà utilisé.", 400);
            }

            var role = await _roleRepository.GetByNameAsync(invitation.AssignedRole)
                ?? await _roleRepository.GetByNameAsync("Player")
                ?? throw new AppException("Rôle introuvable.", 500);

            var user = new User
            {
                Pseudo = dto.Pseudo,
                FirstName = dto.FirstName,
                LastName = dto.LastName,
                Email = email,
                Roles = new List<Role> { role },
            };
            var hasher = new PasswordHasher<User>();
            user.Password = hasher.HashPassword(user, dto.Password);

            await _invitationRepository.ConsumeAsync(invitation, user);
        }

        public async Task<InvitationCheckDto> CheckInvitation(string token)
        {
            var invitation = string.IsNullOrWhiteSpace(token) ? null : await _invitationRepository.FetchUnusedByTokenAsync(token);
            var valid = invitation != null && invitation.ExpiresAt >= DateTime.UtcNow;
            return new InvitationCheckDto { Valid = valid, HasEmail = valid && !string.IsNullOrWhiteSpace(invitation!.Email) };
        }

        public async Task<bool> CheckResetToken(string token) =>
            !string.IsNullOrWhiteSpace(token) && await _passwordResetRepository.IsTokenValidAsync(token);

        public async Task<bool> BootstrapNeeded()
        {
            if (await _userRepository.AnyUserAsync()) return false;
            _bootstrapToken.Ensure();
            return true;
        }

        public async Task Bootstrap(RegisterByInvitationDto dto)
        {
            if (await _userRepository.AnyUserAsync())
                throw new AppException("Bootstrap impossible : des utilisateurs existent déjà.", 403);
            _bootstrapToken.Ensure();
            if (!_bootstrapToken.Matches(dto.Token))
                throw new AppException("Jeton de premier lancement invalide. Il est écrit dans les journaux du serveur.", 403);

            var role = await _roleRepository.GetByNameAsync("SuperAdmin")
                ?? throw new AppException("Rôle SuperAdmin introuvable.", 500);

            var user = new User
            {
                Pseudo = dto.Pseudo,
                FirstName = dto.FirstName,
                LastName = dto.LastName,
                Email = dto.Email?.Trim().ToLowerInvariant() ?? "",
                Roles = new List<Role> { role },
            };
            var hasher = new PasswordHasher<User>();
            user.Password = hasher.HashPassword(user, dto.Password);

            // Re-checked inside a serializable transaction: a concurrent bootstrap loses here.
            // The account gets its default character types with it (UserRepository).
            if (!await _userRepository.CreateFirstUserAsync(user))
                throw new AppException("Bootstrap impossible : des utilisateurs existent déjà.", 403);
            _bootstrapToken.Consume();
        }
    }
}
