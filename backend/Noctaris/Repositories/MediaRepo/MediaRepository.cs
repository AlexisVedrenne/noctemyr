using Noctaris.Exceptions;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Entities;

namespace Noctaris.Repositories.MediaRepo
{
    public class MediaRepository : IMediaRepository
    {
        private readonly NoctarisContext _context;

        public MediaRepository(NoctarisContext context)
        {
            _context = context;
        }


        public async Task<MediaFolder?> FetchFolderByIdAsync(Guid? id)
        {
            return await _context.MediaFolders.SingleOrDefaultAsync(c => c.Id == id);

        }

        public async Task<Object> CreateMediaFile(MediaFile mediaFile)
        {
            _context.MediaFiles.Add(mediaFile);
            await _context.SaveChangesAsync();
            return new { mediaFile.Id, mediaFile.Name };
        }
        public async Task<MediaFile?> FetchMediaFile(Guid id)
        {
            MediaFile? media = await _context.MediaFiles.SingleOrDefaultAsync(mediaFile => mediaFile.Id == id);
            return media;
        }

        public async Task<MediaFolder> CreateFolder(MediaFolder folder, MediaLink link)
        {
            _context.MediaFolders.Add(folder);
            _context.MediaLinks.Add(link);
            await _context.SaveChangesAsync();
            return folder;
        }
        public async Task<MediaFile> CreateMediaSingleFile(MediaFile file, MediaFileLink link)
        {
            _context.MediaFiles.Add(file);
            _context.MediaFileLinks.Add(link);
            await _context.SaveChangesAsync();
            return file;
        }
        public async Task<ICollection<MediaFolder>> FetchAllFolderByEntity(Guid entityId, string entityType)
        {
            // Récupère les dossiers racine
            var roots = await _context.MediaFolders
                .Where(f => _context.MediaLinks
                    .Any(l => l.TargetType == entityType && l.TargetId == entityId && l.FolderId == f.Id))
                .Include(f => f.Files)
                .ToListAsync();

            // Charge récursivement leurs sous-dossiers
            foreach (var folder in roots)
                await LoadSubFoldersAsync(folder);

            return roots;
        }

        private async Task LoadSubFoldersAsync(MediaFolder folder)
        {
            folder.SubFolders = await _context.MediaFolders
                .Where(f => f.ParentId == folder.Id)
                .Include(f => f.Files)
                .ToListAsync();

            foreach (var sub in folder.SubFolders)
                await LoadSubFoldersAsync(sub);
        }

        public async Task<MediaFolder> CreateSubFolder(MediaFolder folder)
        {
            _context.MediaFolders.Add(folder);
            await _context.SaveChangesAsync();
            return folder;
        }
        public async Task<MediaFile?> GetLinkedMediaAsync(Guid entityId, string entityType)
        {
            return await _context.MediaFileLinks
                .Where(l => l.TargetType == entityType && l.TargetId == entityId)
                .Include(l => l.File)
                .Select(l => l.File)
                .FirstOrDefaultAsync();
        }
        public async Task LoadLinkedMediaAsync<TEntity>(
            IEnumerable<TEntity> entities,
            string entityType,
            Action<TEntity, MediaFile?> assign)
            where TEntity : class
        {
            var ids = entities
                .Select(e =>
                {
                    var prop = e.GetType().GetProperty("Id");
                    return prop != null ? (Guid)prop.GetValue(e)! : Guid.Empty;
                })
                .Where(id => id != Guid.Empty)
                .ToList();

            if (!ids.Any()) return;

            var links = await _context.MediaFileLinks
                .Where(l => l.TargetType == entityType && ids.Contains(l.TargetId))
                .Include(l => l.File)
                .ToListAsync();

            foreach (var entity in entities)
            {
                var id = (Guid)entity.GetType().GetProperty("Id")!.GetValue(entity)!;
                var file = links.FirstOrDefault(l => l.TargetId == id)?.File;
                assign(entity, file);
            }
        }
        public async Task<MediaFileLink?> FetchLinkedFileAsync(Guid entityId, string entityType)
        {
            return await _context.MediaFileLinks
            .Where(l => l.TargetType == entityType && l.TargetId == entityId)
            .Include(l => l.File)
            .FirstOrDefaultAsync();


        }
        public async Task DeleteMediaLinkSingleFile(MediaFileLink link)
        {
            _context.MediaFiles.Remove(link.File);
            _context.MediaFileLinks.Remove(link);
            await _context.SaveChangesAsync();

        }
        public async Task RenameFolder(MediaFolder folder)
        {
            _context.MediaFolders.Update(folder);
            await _context.SaveChangesAsync();
        }
        public async Task DeleteFolderRecursiveAsync(Guid folderId)
        {
            var folder = await _context.MediaFolders
            .Include(f => f.Files)
            .Include(f => f.SubFolders)
            .FirstOrDefaultAsync(f => f.Id == folderId);

            if (folder == null)
                throw new AppException("Dossier introuvable.", 404);

            // --- 1️⃣ Supprimer les MediaLink associés à ce dossier ---
            var links = await _context.MediaLinks
                .Where(l => l.FolderId == folder.Id)
                .ToListAsync();

            if (links.Any())
                _context.MediaLinks.RemoveRange(links);

            // --- 2️⃣ Supprimer les fichiers dans ce dossier ---
            foreach (var file in folder.Files.ToList())
            {
                if (System.IO.File.Exists(file.Path))
                    System.IO.File.Delete(file.Path);

                _context.MediaFiles.Remove(file);
            }

            // --- 3️⃣ Supprimer récursivement les sous-dossiers ---
            foreach (var subFolder in folder.SubFolders.ToList())
            {
                await DeleteFolderRecursiveAsync(subFolder.Id);
            }

            // --- 4️⃣ Supprimer le dossier lui-même ---
            _context.MediaFolders.Remove(folder);

            await _context.SaveChangesAsync();

        }
        public async Task DeleteMediaFile(MediaFile file)
        {
            _context.MediaFiles.Remove(file);
            await _context.SaveChangesAsync();
        }

        public async Task<ICollection<MediaFile>> FetchFilesByFolderIdAsync(Guid folderId)
        {
            return await _context.MediaFiles
                .Where(f => f.FolderId == folderId && f.MimeType != null && f.MimeType.StartsWith("image/"))
                .OrderBy(f => f.Name)
                .ToListAsync();
        }

        public async Task ToggleResourceAsync(Guid fileId, bool isResource)
        {
            var file = await _context.MediaFiles.FindAsync(fileId);
            if (file == null) throw new AppException("Fichier introuvable.", 404);
            file.IsResource = isResource;
            await _context.SaveChangesAsync();
        }

        public async Task<ICollection<MediaFile>> FetchResourcesByUserAsync(Guid userId, string? mimeTypePrefix)
        {
            var query = _context.MediaFiles
                .Where(f => f.UploadedById == userId && f.IsResource);

            if (!string.IsNullOrEmpty(mimeTypePrefix))
                query = query.Where(f => f.MimeType != null && f.MimeType.StartsWith(mimeTypePrefix));

            return await query.OrderBy(f => f.Name).ToListAsync();
        }

        public Task<bool> IsFolderCreatorAsync(Guid folderId, Guid userId)
            => _context.MediaFolders.AnyAsync(f => f.Id == folderId && f.CreatedById == userId);

        public Task<bool> IsFileUploaderAsync(Guid fileId, Guid userId)
            => _context.MediaFiles.AnyAsync(f => f.Id == fileId && f.UploadedById == userId);

        public async Task<bool> CanAccessFileAsync(Guid fileId, Guid userId)
        {
            var file = await _context.MediaFiles.FindAsync(fileId);
            if (file == null) return false;
            if (file.UploadedById == userId) return true;

            // Entity-linked file (covers, portraits)
            var fileLink = await _context.MediaFileLinks.FirstOrDefaultAsync(l => l.FileId == fileId);
            if (fileLink != null)
                return await IsEntityAccessibleAsync(fileLink.TargetType, fileLink.TargetId, userId);

            // Folder-based file → walk to root → MediaLink → entity
            if (file.FolderId.HasValue)
            {
                var rootId = await GetRootFolderIdAsync(file.FolderId.Value);
                var link = await _context.MediaLinks.FirstOrDefaultAsync(l => l.FolderId == rootId);
                if (link != null)
                    return await IsEntityAccessibleAsync(link.TargetType, link.TargetId, userId);
            }

            return false;
        }

        private async Task<Guid> GetRootFolderIdAsync(Guid folderId)
        {
            var current = folderId;
            for (var i = 0; i < 10; i++)
            {
                var folder = await _context.MediaFolders
                    .Select(f => new { f.Id, f.ParentId })
                    .FirstOrDefaultAsync(f => f.Id == current);
                if (folder?.ParentId == null) return current;
                current = folder.ParentId.Value;
            }
            return current;
        }

        public Task<bool> CanAccessEntityAsync(string entityType, Guid entityId, Guid userId)
            => IsEntityAccessibleAsync(entityType, entityId, userId);

        private Task<bool> IsCampaignGameMasterAsync(Guid campaignId, Guid userId)
            => _context.Campaigns.AnyAsync(c => c.Id == campaignId && (
                c.World.Owner.Id == userId ||
                c.CampaignUserRoles.Any(r => r.UserId == userId && r.Name == CampaignRole.GameMaster)));

        public async Task<bool> CanEditEntityAsync(string entityType, Guid entityId, Guid userId)
        {
            switch (entityType)
            {
                case "World":
                    return await _context.Worlds.AnyAsync(w => w.Id == entityId && w.Owner.Id == userId);
                case "Campaign":
                    return await IsCampaignGameMasterAsync(entityId, userId);
                case "Map":
                {
                    var campaignId = await _context.Maps.Where(m => m.Id == entityId).Select(m => (Guid?)m.Campaign.Id).FirstOrDefaultAsync();
                    return campaignId is Guid id && await IsCampaignGameMasterAsync(id, userId);
                }
                case "MapPin":
                {
                    var campaignId = await _context.MapPins.Where(p => p.Id == entityId).Select(p => (Guid?)p.MapStage.Map.Campaign.Id).FirstOrDefaultAsync();
                    return campaignId is Guid id && await IsCampaignGameMasterAsync(id, userId);
                }
                case "Character":
                {
                    // The player who owns the character may add its images too (token, portrait, wardrobe),
                    // and the GM of any campaign it takes part in (shared character: origin or link).
                    var character = await _context.Characters.Where(c => c.Id == entityId)
                        .Select(c => new
                        {
                            Origin = c.Campaign.Id,
                            Links = c.CampaignLinks!.Select(l => l.CampaignId).ToList(),
                            OwnerId = c.Owner == null ? (Guid?)null : c.Owner.Id,
                        })
                        .FirstOrDefaultAsync();
                    if (character == null) return false;
                    if (character.OwnerId == userId) return true;
                    foreach (var campaignId in character.Links.Prepend(character.Origin))
                        if (await IsCampaignGameMasterAsync(campaignId, userId)) return true;
                    return false;
                }
                default:
                    return false;
            }
        }

        public async Task<bool> CanEditFolderAsync(Guid folderId, Guid userId)
        {
            var rootId = await GetRootFolderIdAsync(folderId);
            var link = await _context.MediaLinks.FirstOrDefaultAsync(l => l.FolderId == rootId);
            // A folder linked to no item: only its creator.
            if (link == null)
                return await _context.MediaFolders.AnyAsync(f => f.Id == rootId && f.CreatedById == userId);
            return await CanEditEntityAsync(link.TargetType, link.TargetId, userId);
        }

        private async Task<bool> IsEntityAccessibleAsync(string targetType, Guid targetId, Guid userId)
        {
            return targetType switch
            {
                "Campaign" => await _context.CampaignRoles.AnyAsync(r => r.CampaignId == targetId && r.UserId == userId)
                    || await _context.Campaigns.AnyAsync(c => c.Id == targetId && c.World.Owner.Id == userId),
                "World" => await _context.Worlds.AnyAsync(w =>
                    w.Id == targetId && (
                        w.Owner.Id == userId ||
                        w.Campaigns.Any(c => c.CampaignUserRoles.Any(r => r.UserId == userId))
                    )),
                // Member of any campaign the character takes part in (shared character: origin or link).
                "Character" => await _context.Characters.AnyAsync(c =>
                    c.Id == targetId && (
                        c.Campaign.World.Owner.Id == userId ||
                        c.Campaign.CampaignUserRoles.Any(r => r.UserId == userId) ||
                        c.CampaignLinks!.Any(l => l.Campaign.CampaignUserRoles.Any(r => r.UserId == userId))
                    )),
                "Map" => await _context.Maps.AnyAsync(m =>
                    m.Id == targetId && (
                        m.Campaign.World.Owner.Id == userId ||
                        m.Campaign.CampaignUserRoles.Any(r => r.UserId == userId)
                    )),
                _ => false
            };
        }
    }
}
