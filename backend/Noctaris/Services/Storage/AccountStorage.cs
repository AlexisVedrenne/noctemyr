using System.Collections.Concurrent;
using Noctaris.DTOs.Storage;
using Noctaris.Exceptions;
using Noctaris.Repositories.MediaRepo;

namespace Noctaris.Services.Storage
{
    public interface IAccountStorage
    {
        Task<StorageUsageDto> GetUsageAsync(Guid userId);
        Task<ICollection<StoredFileDto>> GetLargestFilesAsync(Guid userId);
        Task<InstanceStorageDto> GetInstanceAsync();

        /// <summary>Bytes the account may still add; null = no limit.</summary>
        Task<long?> GetRoomAsync(Guid userId);

        /// <summary>
        /// Refuses (413) what does not fit in the account. <paramref name="freed"/>: bytes of the account's own file being replaced.
        /// </summary>
        Task EnsureRoomAsync(Guid userId, long bytes, long freed = 0);

        /// <summary>One upload at a time is checked and recorded per account: two at once could both fit, but not together.</summary>
        Task<IDisposable> LockAsync(Guid userId);

        /// <summary>
        /// At startup: records the real size of every file (older rows hold the size that was sent, without the thumbnail).
        /// </summary>
        Task RecountAsync();
    }

    /// <summary>Disk space of each account: every file counts for the account that uploaded it.</summary>
    public class AccountStorage : IAccountStorage
    {
        private const int LargestFilesShown = 50;
        private static readonly ConcurrentDictionary<Guid, SemaphoreSlim> Locks = new();

        private readonly IStorageRepository _repository;
        private readonly IDiskSpace _disk;
        private readonly ILogger<AccountStorage> _logger;

        public AccountStorage(IStorageRepository repository, IDiskSpace disk, ILogger<AccountStorage> logger)
        {
            _repository = repository;
            _disk = disk;
            _logger = logger;
        }

        public async Task<StorageUsageDto> GetUsageAsync(Guid userId)
        {
            var (used, count) = await _repository.GetUsageAsync(userId);
            return new StorageUsageDto { UsedBytes = used, FileCount = count, LimitBytes = await _repository.GetLimitBytesAsync(userId) };
        }

        public Task<ICollection<StoredFileDto>> GetLargestFilesAsync(Guid userId) =>
            _repository.GetLargestFilesAsync(userId, LargestFilesShown);

        public async Task<InstanceStorageDto> GetInstanceAsync()
        {
            var (used, count) = await _repository.GetUsageAsync(null);
            return new InstanceStorageDto { UsedBytes = used, FileCount = count, FreeBytes = _disk.FreeBytes, ReserveBytes = _disk.ReserveBytes };
        }

        public async Task<long?> GetRoomAsync(Guid userId)
        {
            if (await _repository.GetLimitBytesAsync(userId) is not long limit) return null;
            var (used, _) = await _repository.GetUsageAsync(userId);
            return Math.Max(0, limit - used);
        }

        public async Task EnsureRoomAsync(Guid userId, long bytes, long freed = 0)
        {
            if (await _repository.GetLimitBytesAsync(userId) is not long limit) return;
            var (used, _) = await _repository.GetUsageAsync(userId);
            var left = limit - used + freed;
            if (bytes <= left) return;
            throw new AppException(
                $"Plus assez d'espace : cet envoi demande {ToMbUp(bytes)} Mo, il vous reste {Math.Max(0, left) / StorageSize.Mb} Mo sur {limit / StorageSize.Mb} Mo. Supprimez des fichiers dans votre profil, onglet Stockage.",
                413);
        }

        public async Task<IDisposable> LockAsync(Guid userId)
        {
            var gate = Locks.GetOrAdd(userId, _ => new SemaphoreSlim(1, 1));
            await gate.WaitAsync();
            return new Release(gate);
        }

        public async Task RecountAsync()
        {
            var corrected = 0;
            foreach (var file in await _repository.GetSizesAsync())
            {
                var real = StoredFile.SizeOnDisk(file.Path);
                if (real == file.Size) continue;
                await _repository.SetSizeAsync(file.Id, real);
                corrected++;
            }
            if (corrected > 0) _logger.LogInformation("Storage: size of {Count} files corrected.", corrected);
        }

        private static long ToMbUp(long bytes) => (bytes + StorageSize.Mb - 1) / StorageSize.Mb;

        private sealed class Release(SemaphoreSlim gate) : IDisposable
        {
            public void Dispose() => gate.Release();
        }
    }
}
