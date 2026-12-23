using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.DTOs.Admin;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Services.Email;
using Noctaris.Services.Storage;

namespace Noctaris.Services.Admin
{
    public interface IInstanceSettingsService
    {
        Task<InstanceSettingsDto> GetAsync();
        Task<InstanceSettingsDto> UpdateAsync(UpdateInstanceSettingsDto dto);

        /// <summary>Anyone may ask for an account: turned on by the admin, and mails can leave.</summary>
        Task<bool> IsRegistrationOpenAsync();
    }

    /// <summary>Settings of the whole instance. No row yet = the defaults (everything closed).</summary>
    public class InstanceSettingsService : IInstanceSettingsService
    {
        private readonly NoctarisContext _context;
        private readonly IEmailService _email;

        public InstanceSettingsService(NoctarisContext context, IEmailService email)
        {
            _context = context;
            _email = email;
        }

        public async Task<InstanceSettingsDto> GetAsync() => ToDto(await ReadAsync());

        public async Task<InstanceSettingsDto> UpdateAsync(UpdateInstanceSettingsDto dto)
        {
            // Turning it off must stay possible when the mail server is gone.
            if (dto.OpenRegistration == true && !_email.IsConfigured)
                throw new AppException("L'inscription libre demande un serveur mail : réglez SMTP d'abord.", 400);
            if (dto.AccountStorageLimitMb is int limit && !StorageSize.IsValidLimit(limit))
                throw new AppException("Limite d'espace invalide.", 400);

            var settings = await _context.InstanceSettings.FirstOrDefaultAsync(s => s.Id == InstanceSettings.SingleId);
            if (settings == null)
            {
                settings = new InstanceSettings();
                _context.InstanceSettings.Add(settings);
            }
            // Opened to strangers without a limit: one is set, which the admin may change or remove afterwards.
            if (dto.OpenRegistration == true && !settings.OpenRegistration && settings.AccountStorageLimitMb == 0)
                settings.AccountStorageLimitMb = StorageSize.DefaultLimitMb;
            settings.OpenRegistration = dto.OpenRegistration ?? settings.OpenRegistration;
            settings.AccountStorageLimitMb = dto.AccountStorageLimitMb ?? settings.AccountStorageLimitMb;
            settings.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync();
            return ToDto(settings);
        }

        public async Task<bool> IsRegistrationOpenAsync() => _email.IsConfigured && (await ReadAsync()).OpenRegistration;

        private async Task<InstanceSettings> ReadAsync() =>
            await _context.InstanceSettings.AsNoTracking().FirstOrDefaultAsync(s => s.Id == InstanceSettings.SingleId)
            ?? new InstanceSettings();

        private InstanceSettingsDto ToDto(InstanceSettings settings) => new()
        {
            OpenRegistration = settings.OpenRegistration,
            MailConfigured = _email.IsConfigured,
            AccountStorageLimitMb = settings.AccountStorageLimitMb,
        };
    }
}
