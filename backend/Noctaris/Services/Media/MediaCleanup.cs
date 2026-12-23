using Noctaris.Entities;
using Noctaris.Repositories.MediaRepo;
using Noctaris.Services.Storage;

namespace Noctaris.Services.MediaService
{
    public interface IMediaCleanup
    {
        /// <summary>
        /// Deletes an item (world, campaign, map, character) with <paramref name="delete"/>, then the media of everything
        /// that went with it. Without this, the files would stay on the disk and count for their owner, out of reach.
        /// </summary>
        Task DeleteWithMediaAsync(Guid itemId, Func<Task> delete);

        Task DeleteAccountAsync(User user);
    }

    public class MediaCleanup : IMediaCleanup
    {
        private readonly IMediaCleanupRepository _repository;
        private readonly ILogger<MediaCleanup> _logger;

        public MediaCleanup(IMediaCleanupRepository repository, ILogger<MediaCleanup> logger)
        {
            _repository = repository;
            _logger = logger;
        }

        public async Task DeleteWithMediaAsync(Guid itemId, Func<Task> delete)
        {
            var items = await _repository.FetchItemsUnderAsync(itemId);
            await delete();
            StoredFile.DeleteAll(await _repository.RemoveMediaOfDeletedAsync(items), _logger);
        }

        public async Task DeleteAccountAsync(User user) =>
            StoredFile.DeleteAll(await _repository.DeleteAccountAsync(user), _logger);
    }
}
