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
            try
            {
                return await _context.MediaFolders.SingleOrDefaultAsync(c => c.Id == id);
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de la récupération d'un dossier", ex);
            }

        }

        public async Task<Object> CreateMediaFile(MediaFile mediaFile)
        {
            try
            {
                _context.MediaFiles.Add(mediaFile);
                await _context.SaveChangesAsync();
                return new { mediaFile.Id, mediaFile.Name };
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de l'enregistrement d'un fichier.", ex);
            }
        }
        public async Task<MediaFile?> FetchMediaFile(Guid id)
        {
            try
            {
                MediaFile? media = await _context.MediaFiles.SingleOrDefaultAsync(mediaFile => mediaFile.Id == id);
                return media;
            }
            catch (Exception ex)
            {
                throw new Exception("Erreur lors de l'enregistrement d'un fichier.", ex);
            }
        }

        public async Task<MediaFolder> CreateFolder(MediaFolder folder, MediaLink link)
        {
            try
            {
                _context.MediaFolders.Add(folder);
                _context.MediaLinks.Add(link);
                await _context.SaveChangesAsync();
                return folder;

            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de créer le dossier.", ex);
            }
        }
        public async Task<MediaFile> CreateMediaSingleFile(MediaFile file, MediaFileLink link)
        {
            try
            {
                _context.MediaFiles.Add(file);
                _context.MediaFileLinks.Add(link);
                await _context.SaveChangesAsync();
                return file;

            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de créer le fichier.", ex);
            }
        }
        public async Task<ICollection<MediaFolder>> FetchAllFolderByEntity(Guid entityId, string entityType)
        {
            try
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
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer les dossiers.", ex);
            }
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
            try
            {
                return await _context.MediaFileLinks
                .Where(l => l.TargetType == entityType && l.TargetId == entityId)
                .Include(l => l.File)
                .FirstOrDefaultAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer les les liens.", ex);
            }


        }
        public async Task DeleteMediaLinkSingleFile(MediaFileLink link)
        {
            try
            {
                _context.MediaFiles.Remove(link.File);
                _context.MediaFileLinks.Remove(link);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de supprimer les le lien et le fichier.", ex);
            }

        }
        public async Task RenameFolder(MediaFolder folder)
        {
            try
            {
                _context.MediaFolders.Update(folder);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de renommer le fichier.", ex);
            }
        }
        public async Task DeleteFolderRecursiveAsync(Guid folderId)
        {
            try
            {
                var folder = await _context.MediaFolders
                .Include(f => f.Files)
                .Include(f => f.SubFolders)
                .FirstOrDefaultAsync(f => f.Id == folderId);

                if (folder == null)
                    throw new Exception("Dossier introuvable.");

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
            catch (Exception ex)
            {
                throw new Exception("Impossible de supprimer le dossier", ex);
            }

        }
        public async Task DeleteMediaFile(MediaFile file)
        {
            try
            {
                _context.MediaFiles.Remove(file);
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Impossinle de supprimer le media", ex);
            }
        }

        public async Task<ICollection<MediaFile>> FetchFilesByFolderIdAsync(Guid folderId)
        {
            try
            {
                return await _context.MediaFiles
                    .Where(f => f.FolderId == folderId && f.MimeType != null && f.MimeType.StartsWith("image/"))
                    .OrderBy(f => f.Name)
                    .ToListAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer les fichiers du dossier.", ex);
            }
        }

        public async Task ToggleResourceAsync(Guid fileId, bool isResource)
        {
            try
            {
                var file = await _context.MediaFiles.FindAsync(fileId);
                if (file == null) throw new Exception("Fichier introuvable.");
                file.IsResource = isResource;
                await _context.SaveChangesAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de modifier le statut ressource.", ex);
            }
        }

        public async Task<ICollection<MediaFile>> FetchResourcesByUserAsync(Guid userId, string? mimeTypePrefix)
        {
            try
            {
                var query = _context.MediaFiles
                    .Where(f => f.UploadedById == userId && f.IsResource);

                if (!string.IsNullOrEmpty(mimeTypePrefix))
                    query = query.Where(f => f.MimeType != null && f.MimeType.StartsWith(mimeTypePrefix));

                return await query.OrderBy(f => f.Name).ToListAsync();
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer les ressources.", ex);
            }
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
                "Character" => await _context.Characters.AnyAsync(c =>
                    c.Id == targetId && (
                        c.Campaign.World.Owner.Id == userId ||
                        c.Campaign.CampaignUserRoles.Any(r => r.UserId == userId)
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
