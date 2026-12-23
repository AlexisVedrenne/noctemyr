using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.DTOs.Storage;
using Noctaris.Entities;
using Noctaris.Services.Storage;

namespace Noctaris.Repositories.MediaRepo
{
    public record StoredSize(Guid Id, string Path, long Size);

    public interface IStorageRepository
    {
        /// <summary>Bytes and number of files of an account, or of the whole instance (null).</summary>
        Task<(long Bytes, int Files)> GetUsageAsync(Guid? userId);
        Task<Dictionary<Guid, long>> GetUsageByAccountAsync();
        /// <summary>Limit that applies to the account: its own, else the instance's. Null = none (always for a super admin).</summary>
        Task<long?> GetLimitBytesAsync(Guid userId);
        Task<ICollection<StoredFileDto>> GetLargestFilesAsync(Guid userId, int count);
        Task<ICollection<StoredSize>> GetSizesAsync();
        Task SetSizeAsync(Guid fileId, long size);
    }

    public class StorageRepository : IStorageRepository
    {
        private readonly NoctarisContext _context;

        public StorageRepository(NoctarisContext context)
        {
            _context = context;
        }

        public async Task<(long Bytes, int Files)> GetUsageAsync(Guid? userId)
        {
            var files = _context.MediaFiles.Where(f => userId == null || f.UploadedById == userId);
            return (await files.SumAsync(f => f.Size), await files.CountAsync());
        }

        public Task<Dictionary<Guid, long>> GetUsageByAccountAsync() =>
            _context.MediaFiles
                .GroupBy(f => f.UploadedById)
                .Select(g => new { g.Key, Bytes = g.Sum(f => f.Size) })
                .ToDictionaryAsync(x => x.Key, x => x.Bytes);

        public async Task<long?> GetLimitBytesAsync(Guid userId)
        {
            var account = await _context.Users
                .Where(u => u.Id == userId)
                .Select(u => new { u.StorageLimitMb, IsSuperAdmin = u.Roles.Any(r => r.Name == "SuperAdmin") })
                .SingleOrDefaultAsync();
            if (account == null || account.IsSuperAdmin) return null;
            var mb = account.StorageLimitMb ?? await _context.InstanceSettings
                .Where(s => s.Id == InstanceSettings.SingleId)
                .Select(s => s.AccountStorageLimitMb)
                .FirstOrDefaultAsync();
            return mb == 0 ? null : mb * StorageSize.Mb;
        }

        public async Task<ICollection<StoredFileDto>> GetLargestFilesAsync(Guid userId, int count) =>
            await _context.MediaFiles
                .Where(f => f.UploadedById == userId)
                .OrderByDescending(f => f.Size).ThenBy(f => f.Name)
                .Take(count)
                .Select(f => new StoredFileDto { Id = f.Id, Name = f.Name, MimeType = f.MimeType, Size = f.Size, CreatedAt = f.CreatedAt })
                .ToListAsync();

        public async Task<ICollection<StoredSize>> GetSizesAsync() =>
            await _context.MediaFiles.Select(f => new StoredSize(f.Id, f.Path, f.Size)).ToListAsync();

        public Task SetSizeAsync(Guid fileId, long size) =>
            _context.MediaFiles.Where(f => f.Id == fileId).ExecuteUpdateAsync(s => s.SetProperty(f => f.Size, size));
    }
}
