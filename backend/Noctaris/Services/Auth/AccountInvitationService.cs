using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Caching.Memory;
using Noctaris.DTOs.Auth;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.InvitationRepo;
using Noctaris.Repositories.RoleRepo;
using Noctaris.Repositories.UserRepo;
using Noctaris.Services.Admin;
using Noctaris.Services.Email;

namespace Noctaris.Services.Auth
{
    /// <summary>
    /// Account links: created by an admin, or asked by a visitor when the instance lets anyone sign up. Both are
    /// an <see cref="Invitation"/>, so an account asked by a visitor only exists once its address is verified.
    /// </summary>
    public class AccountInvitationService : IAccountInvitationService
    {
        private static readonly string[] InvitableRoles = ["SuperAdmin", "Admin", "Player"];
        private const int SignupHours = 24;
        /// <summary>One mail at most per address in this time, whoever asks.</summary>
        private static readonly TimeSpan MailCooldown = TimeSpan.FromMinutes(5);

        private readonly IUserRepository _userRepository;
        private readonly IRoleRepository _roleRepository;
        private readonly IInvitationRepository _invitationRepository;
        private readonly IInstanceSettingsService _settings;
        private readonly IEmailService _emailService;
        private readonly IMemoryCache _cache;
        private readonly IConfiguration _config;
        private readonly ILogger<AccountInvitationService> _logger;

        public AccountInvitationService(IUserRepository userRepository, IRoleRepository roleRepository, IInvitationRepository invitationRepository,
            IInstanceSettingsService settings, IEmailService emailService, IMemoryCache cache, IConfiguration config, ILogger<AccountInvitationService> logger)
        {
            _userRepository = userRepository;
            _roleRepository = roleRepository;
            _invitationRepository = invitationRepository;
            _settings = settings;
            _emailService = emailService;
            _cache = cache;
            _config = config;
            _logger = logger;
        }

        public async Task<InvitationCreatedDto> CreateAsync(Guid createdById, CreateInvitationDto dto)
        {
            if (!InvitableRoles.Contains(dto.AssignedRole))
                throw new AppException("Rôle inconnu.", 400);
            if (dto.ExpiresInHours < 1 || dto.ExpiresInHours > 24 * 30)
                throw new AppException("La durée doit être comprise entre 1 heure et 30 jours.", 400);

            string? email = null;
            if (!string.IsNullOrWhiteSpace(dto.Email))
            {
                email = ValidEmail(dto.Email);
                if (await _userRepository.GetByEmailAsync(email) != null)
                    throw new AppException("Un compte utilise déjà cette adresse email.", 409);
            }

            var token = NewToken();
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
                    await _emailService.SendAsync(email, email, $"Invitation {Noctaris.Helpers.AppInfo.Name}", "Invitation", new Dictionary<string, string>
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

        public async Task RegisterAsync(RegisterByInvitationDto dto)
        {
            var invitation = await _invitationRepository.FetchUnusedByTokenAsync(dto.Token);

            if (invitation == null || !await IsUsableAsync(invitation))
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

        public async Task<InvitationCheckDto> CheckAsync(string token)
        {
            var invitation = string.IsNullOrWhiteSpace(token) ? null : await _invitationRepository.FetchUnusedByTokenAsync(token);
            var valid = invitation != null && await IsUsableAsync(invitation);
            return new InvitationCheckDto { Valid = valid, HasEmail = valid && !string.IsNullOrWhiteSpace(invitation!.Email) };
        }

        public Task<bool> IsSignupOpenAsync() => _settings.IsRegistrationOpenAsync();

        public async Task RequestSignupAsync(SignupRequestDto dto, bool english)
        {
            if (!await _settings.IsRegistrationOpenAsync())
                throw new AppException("L'inscription libre est désactivée sur cette instance.", 403);

            var email = ValidEmail(dto.Email);

            // From here the answer never tells whether the address has an account: a mail leaves in both
            // cases, and only the owner of the address reads which.
            var cooldown = $"signup-mail:{email}";
            if (_cache.TryGetValue(cooldown, out _)) return;
            _cache.Set(cooldown, true, MailCooldown);

            try
            {
                if (await _userRepository.GetByEmailAsync(email) != null)
                {
                    await _emailService.SendAsync(email, email, SignupMails.KnownSubject(english), SignupMails.Template, SignupMails.Known(english, FrontendUrl() + "/"));
                    return;
                }

                var invitation = new Invitation
                {
                    Token = NewToken(),
                    Email = email,
                    AssignedRole = "Player",
                    CreatedById = null,
                    ExpiresAt = DateTime.UtcNow.AddHours(SignupHours),
                };
                await _invitationRepository.ReplaceSignupAsync(invitation);

                var link = $"{FrontendUrl()}/register?token={Uri.EscapeDataString(invitation.Token)}";
                // Back to the campaign they were invited to, once the account exists.
                if (!string.IsNullOrWhiteSpace(dto.CampaignToken))
                    link += $"&campaign={Uri.EscapeDataString(dto.CampaignToken)}";
                await _emailService.SendAsync(email, email, SignupMails.NewSubject(english), SignupMails.Template, SignupMails.New(english, link, SignupHours));
            }
            catch (Exception ex)
            {
                // Same answer for a known and an unknown address here too.
                _cache.Remove(cooldown);
                _logger.LogError(ex, "Open registration: the mail could not be sent");
                throw new AppException("Le mail n'a pas pu partir. Réessayez plus tard ou contactez l'administrateur.", 502);
            }
        }

        /// <summary>Not expired; a link asked by a visitor also stops working when the admin closes registration.</summary>
        private async Task<bool> IsUsableAsync(Invitation invitation) =>
            invitation.ExpiresAt >= DateTime.UtcNow
            && (invitation.CreatedById != null || await _settings.IsRegistrationOpenAsync());

        private static string ValidEmail(string? value)
        {
            var email = (value ?? string.Empty).Trim().ToLowerInvariant();
            if (!System.Net.Mail.MailAddress.TryCreate(email, out var parsed) || parsed.Address != email || !email.Contains('.'))
                throw new AppException("Adresse email invalide.", 400);
            return email;
        }

        private static string NewToken() => Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32));

        // Hash-mode router: links must go through "/#". The setting carries it (appsettings, docker-compose).
        private string FrontendUrl() => _config["FrontendUrl"] ?? "http://localhost:9000/#";
    }
}
