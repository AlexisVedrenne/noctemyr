using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.MediaRepo
{
    /// <summary>Removes media rows in an order the database accepts. The files on the disk are the caller's job, afterwards.</summary>
    internal static class MediaRemoval
    {
        /// <summary>The folders and everything below them.</summary>
        public static async Task<HashSet<Guid>> FolderTreeAsync(NoctarisContext context, IEnumerable<Guid> rootIds)
        {
            var all = rootIds.ToHashSet();
            var level = all.ToList();
            while (level.Count > 0)
            {
                var parents = level;
                var children = await context.MediaFolders
                    .Where(f => f.ParentId != null && parents.Contains(f.ParentId.Value))
                    .Select(f => f.Id)
                    .ToListAsync();
                level = children.Where(all.Add).ToList();
            }
            return all;
        }

        /// <summary>Deletes these rows; returns the paths of the files, to delete from the disk.</summary>
        public static async Task<List<string>> RemoveAsync(NoctarisContext context, ICollection<Guid> folderIds, ICollection<MediaFile> files)
        {
            var fileIds = files.Select(f => f.Id).ToList();
            // Covers and pictures: their foreign keys refuse the deletion of the file.
            await context.Campaigns.Where(c => c.CoverId != null && fileIds.Contains(c.CoverId.Value))
                .ExecuteUpdateAsync(s => s.SetProperty(c => c.CoverId, (Guid?)null));
            await context.Worlds.Where(w => w.Cover != null && fileIds.Contains(w.Cover.Id))
                .ExecuteUpdateAsync(s => s.SetProperty(w => EF.Property<Guid?>(w, "CoverId"), (Guid?)null));
            await context.Users.Where(u => u.Picture != null && fileIds.Contains(u.Picture.Id))
                .ExecuteUpdateAsync(s => s.SetProperty(u => EF.Property<Guid?>(u, "PictureId"), (Guid?)null));

            context.MediaFiles.RemoveRange(files);
            context.MediaFolders.RemoveRange(await context.MediaFolders.Where(f => folderIds.Contains(f.Id)).ToListAsync());
            await context.SaveChangesAsync();
            return files.Select(f => f.Path).ToList();
        }
    }
}
