using System.Net;
using System.Security.Claims;
using Noctaris.DTOs.Demo;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Mappers;
using Noctaris.Repositories.UserRepo;
using Noctaris.Services.Auth;

namespace Noctaris.Services.Demo
{
    public interface IDemoService
    {
        DemoStatusDto GetStatus();
        DemoPoolDto GetPool();
        /// <summary>Session of a demo account that may still upload: to prepare its table, without going through the sign-in limit.</summary>
        Task<DemoSessionDto> OpenSetupSessionAsync(string pseudo);
        Task AddTableAsync(NewDemoTableDto dto);
        /// <summary>A page of the visitor is open: their table is not given back yet.</summary>
        void Seen(Guid accountId);
        Task<DemoStartDto> StartAsync(string language, IPAddress? address);
    }

    public class DemoService : IDemoService
    {
        private static readonly string[] Languages = ["fr", "en"];
        private static readonly TimeSpan SetupLifetime = TimeSpan.FromMinutes(15);
        private readonly DemoOptions _options;
        private readonly DemoTables _tables;
        private readonly IUserRepository _users;
        private readonly SessionTokens _tokens;

        public DemoService(DemoOptions options, DemoTables tables, IUserRepository users, SessionTokens tokens)
        {
            _options = options;
            _tables = tables;
            _users = users;
            _tokens = tokens;
        }

        public DemoStatusDto GetStatus() => new()
        {
            Enabled = _options.Enabled,
            TableMinutes = (int)_options.TableLifetime.TotalMinutes,
            IdleMinutes = (int)_options.IdleAfter.TotalMinutes,
        };

        public void Seen(Guid accountId) => _tables.Seen(accountId, DateTime.UtcNow);

        public DemoPoolDto GetPool()
        {
            EnsureEnabled();
            var (ready, open) = _tables.Count();
            return new DemoPoolDto { Ready = Languages.ToDictionary(l => l, l => ready.GetValueOrDefault(l)), Open = open, Max = _options.MaxTables };
        }

        public async Task<DemoSessionDto> OpenSetupSessionAsync(string pseudo)
        {
            EnsureEnabled();
            var user = EnsureDemoAccount(await _users.GetByPseudoAsync(pseudo));
            return SessionOf(user, SetupLifetime, new Claim(NotInDemoAttribute.SetupClaim, "1"));
        }

        public async Task AddTableAsync(NewDemoTableDto dto)
        {
            EnsureEnabled();
            if (!Languages.Contains(dto.Language) || !dto.AccountIds.Contains(dto.GameMasterId) || !dto.AccountIds.Contains(dto.PlayerId))
                throw new AppException("Table de démo invalide.", 400);
            foreach (var id in dto.AccountIds) EnsureDemoAccount(await _users.GetByIdAsync(id));
            // The GM first: their world goes with them, and with it most of what the players own.
            var accounts = dto.AccountIds.Distinct().OrderByDescending(id => id == dto.GameMasterId).ToList();
            _tables.Add(new DemoTable(dto.Language, dto.CampaignId, dto.GameMasterId, dto.PlayerId, accounts));
        }

        public async Task<DemoStartDto> StartAsync(string language, IPAddress? address)
        {
            EnsureEnabled();
            var (table, refusal) = _tables.Take(Languages.Contains(language) ? language : "en", address, DateTime.UtcNow);
            if (refusal == DemoRefusal.TooManyStarts)
                throw new AppException("Vous avez déjà ouvert plusieurs tables de démo. Réessayez dans une heure.", 429);
            if (table?.EndsAt is not DateTime endsAt)
                throw new AppException("La démo est complète pour le moment. Réessayez dans quelques minutes.", 409);

            var lifetime = endsAt - DateTime.UtcNow;
            return new DemoStartDto
            {
                CampaignId = table.CampaignId,
                SecondsLeft = (int)lifetime.TotalSeconds,
                GameMaster = SessionOf(EnsureDemoAccount(await _users.GetByIdAsync(table.GameMasterId)), lifetime),
                Player = SessionOf(EnsureDemoAccount(await _users.GetByIdAsync(table.PlayerId)), lifetime),
            };
        }

        private DemoSessionDto SessionOf(User user, TimeSpan lifetime, params Claim[] extra) =>
            new() { Token = _tokens.Issue(user, lifetime, extra), User = user.ToUserDto() };

        private void EnsureEnabled()
        {
            if (!_options.Enabled) throw new AppException("La démo n'est pas activée sur cette instance.", 404);
        }

        private static User EnsureDemoAccount(User? user) =>
            user != null && DemoOptions.IsDemoEmail(user.Email) ? user : throw new AppException("Ce compte n'appartient pas à la démo.", 400);
    }
}
