using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.MediaRepo
{
    public interface IMediaCleanupRepository
    {
        /// <summary>The item and what is deleted with it, as far as media can be attached to them (worlds, campaigns, maps, pins, characters).</summary>
        Task<ICollection<Guid>> FetchItemsUnderAsync(Guid itemId);

        /// <summary>
        /// Removes the media of those items that no longer exist; returns the paths of the files to delete.
        /// Files marked as a resource, or used by something that still exists, stay in their owner's library.
        /// </summary>
        Task<List<string>> RemoveMediaOfDeletedAsync(ICollection<Guid> itemIds);

        /// <summary>
        /// Deletes an account, its worlds and their media, in one transaction; returns the paths of the files to delete.
        /// What it had added to other people's worlds stays there and goes to the owner of the world.
        /// </summary>
        Task<List<string>> DeleteAccountAsync(User user);
    }

    public class MediaCleanupRepository : IMediaCleanupRepository
    {
        private readonly NoctarisContext _context;

        public MediaCleanupRepository(NoctarisContext context)
        {
            _context = context;
        }

        public Task<ICollection<Guid>> FetchItemsUnderAsync(Guid itemId) => FetchItemsAsync(itemId, null);

        private async Task<ICollection<Guid>> FetchItemsAsync(Guid? itemId, Guid? ownerId)
        {
            var worlds = await _context.Worlds.Where(w => w.Id == itemId || w.Owner.Id == ownerId).Select(w => w.Id).ToListAsync();
            var campaigns = await _context.Campaigns.Where(c => c.Id == itemId || worlds.Contains(c.WorldId)).Select(c => c.Id).ToListAsync();
            var maps = await _context.Maps.Where(m => m.Id == itemId || campaigns.Contains(m.Campaign.Id)).Select(m => m.Id).ToListAsync();
            var pins = await _context.MapPins.Where(p => p.Id == itemId || maps.Contains(p.MapStage.Map.Id)).Select(p => p.Id).ToListAsync();
            var characters = await _context.Characters.Where(c => c.Id == itemId || campaigns.Contains(c.Campaign.Id)).Select(c => c.Id).ToListAsync();
            return [.. worlds, .. campaigns, .. maps, .. pins, .. characters];
        }

        public async Task<List<string>> RemoveMediaOfDeletedAsync(ICollection<Guid> itemIds)
        {
            var alive = (await _context.Worlds.Where(w => itemIds.Contains(w.Id)).Select(w => w.Id)
                .Union(_context.Campaigns.Where(c => itemIds.Contains(c.Id)).Select(c => c.Id))
                .Union(_context.Maps.Where(m => itemIds.Contains(m.Id)).Select(m => m.Id))
                .Union(_context.MapPins.Where(p => itemIds.Contains(p.Id)).Select(p => p.Id))
                .Union(_context.Characters.Where(c => itemIds.Contains(c.Id)).Select(c => c.Id))
                .ToListAsync()).ToHashSet();
            var gone = itemIds.Where(id => !alive.Contains(id)).ToList();
            if (gone.Count == 0) return [];

            var roots = await _context.MediaLinks.Where(l => gone.Contains(l.TargetId)).Select(l => l.FolderId).ToListAsync();
            var folderIds = await MediaRemoval.FolderTreeAsync(_context, roots);
            var links = await _context.MediaFileLinks.Where(l => gone.Contains(l.TargetId)).ToListAsync();
            var linkedIds = links.Select(l => l.FileId).ToList();
            var files = await _context.MediaFiles
                .Where(f => linkedIds.Contains(f.Id) || (f.FolderId != null && folderIds.Contains(f.FolderId.Value)))
                .ToListAsync();

            var used = await UsedAsync(files.Select(f => f.Id).ToList());
            var kept = files.Where(f => f.IsResource || used.Contains(f.Id)).ToList();
            foreach (var file in kept) file.FolderId = null;
            _context.MediaFileLinks.RemoveRange(links);
            return await MediaRemoval.RemoveAsync(_context, folderIds, files.Except(kept).ToList());
        }

        /// <summary>Those of the files that a level, a track, a pin, an item or a character shows.</summary>
        private async Task<HashSet<Guid>> UsedAsync(List<Guid> ids)
        {
            var used = await _context.MapStages.Select(s => s.MediaFileId)
                .Union(_context.MapStages.Select(s => s.AmbientAudioFileId))
                .Union(_context.PlaylistTracks.Select(t => t.MediaFileId))
                .Union(_context.MapPins.Select(p => p.MediaFileId))
                .Union(_context.InventoryItems.Select(i => i.ImageMediaFileId))
                .Union(_context.Characters.Select(c => c.MediaFileId))
                .Union(_context.Characters.Select(c => c.TokenMediaFileId))
                .Union(_context.CampaignCharacters.Select(c => c.TokenMediaFileId))
                .Where(id => id != null && ids.Contains(id.Value))
                .ToListAsync();
            return used.Select(id => id!.Value).ToHashSet();
        }

        public async Task<List<string>> DeleteAccountAsync(User user)
        {
            await using var tx = await _context.Database.BeginTransactionAsync();
            var items = await FetchItemsAsync(null, user.Id);
            await _context.Worlds.Where(w => w.Owner.Id == user.Id).ExecuteDeleteAsync();
            var paths = await RemoveMediaOfDeletedAsync(items);

            // Left: what the account had added to other people's worlds, and files attached to nothing.
            var owners = new Dictionary<Guid, Guid?>();
            var orphanFolders = new List<Guid>();
            foreach (var folder in await _context.MediaFolders.Where(f => f.CreatedById == user.Id).ToListAsync())
            {
                if (await OwnerOfFolderAsync(folder.Id, user.Id, owners) is Guid owner) folder.CreatedById = owner;
                else orphanFolders.Add(folder.Id);
            }
            var orphanTree = await MediaRemoval.FolderTreeAsync(_context, orphanFolders);
            var orphanFiles = await _context.MediaFiles
                .Where(f => f.FolderId != null && orphanTree.Contains(f.FolderId.Value) && f.UploadedById != user.Id)
                .ToListAsync();
            foreach (var file in await _context.MediaFiles.Where(f => f.UploadedById == user.Id).ToListAsync())
            {
                var target = await _context.MediaFileLinks.Where(l => l.FileId == file.Id).Select(l => (Guid?)l.TargetId).FirstOrDefaultAsync();
                var owner = target is Guid id ? await OwnerOfItemAsync(id, user.Id)
                    : file.FolderId is Guid folderId ? await OwnerOfFolderAsync(folderId, user.Id, owners)
                    : null;
                if (owner is Guid newOwner) file.UploadedById = newOwner;
                else orphanFiles.Add(file);
            }
            paths.AddRange(await MediaRemoval.RemoveAsync(_context, orphanTree, orphanFiles));

            _context.Users.Remove(user);
            await _context.SaveChangesAsync();
            await tx.CommitAsync();
            return paths;
        }

        private async Task<Guid?> OwnerOfFolderAsync(Guid folderId, Guid leavingId, Dictionary<Guid, Guid?> known)
        {
            if (known.TryGetValue(folderId, out var owner)) return owner;
            var folder = await _context.MediaFolders.Where(f => f.Id == folderId).Select(f => new { f.ParentId }).FirstOrDefaultAsync();
            if (folder?.ParentId is Guid parent)
                return known[folderId] = await OwnerOfFolderAsync(parent, leavingId, known);
            var target = await _context.MediaLinks.Where(l => l.FolderId == folderId).Select(l => (Guid?)l.TargetId).FirstOrDefaultAsync();
            return known[folderId] = target is Guid id ? await OwnerOfItemAsync(id, leavingId) : null;
        }

        /// <summary>Owner of the world the item belongs to; null when the item no longer exists.</summary>
        private async Task<Guid?> OwnerOfItemAsync(Guid itemId, Guid leavingId)
        {
            var owner = await _context.Worlds.Where(w => w.Id == itemId).Select(w => (Guid?)w.Owner.Id).FirstOrDefaultAsync()
                ?? await _context.Campaigns.Where(c => c.Id == itemId).Select(c => (Guid?)c.World.Owner.Id).FirstOrDefaultAsync()
                ?? await _context.Maps.Where(m => m.Id == itemId).Select(m => (Guid?)m.Campaign.World.Owner.Id).FirstOrDefaultAsync()
                ?? await _context.MapPins.Where(p => p.Id == itemId).Select(p => (Guid?)p.MapStage.Map.Campaign.World.Owner.Id).FirstOrDefaultAsync()
                ?? await _context.Characters.Where(c => c.Id == itemId).Select(c => (Guid?)c.Campaign.World.Owner.Id).FirstOrDefaultAsync();
            return owner == leavingId ? null : owner;
        }
    }
}
