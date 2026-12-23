using Noctaris.Mappers;
using Microsoft.EntityFrameworkCore;
using Noctaris.DTOs.Media;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.MediaRepo;
using Noctaris.Helpers;
using Noctaris.Services.Storage;

namespace Noctaris.Services.MediaService
{
    public class MediaService : IMediaService
    {
        private readonly IWebHostEnvironment _env;
        private readonly IMediaRepository _mediaRepository;

        private readonly IAccountStorage _storage;
        private readonly IDiskSpace _disk;
        private readonly ILogger<MediaService> _logger;

        public MediaService(IWebHostEnvironment env, IMediaRepository mediaRepository, IAccountStorage storage, IDiskSpace disk, ILogger<MediaService> logger)
        {
            _env = env;
            _mediaRepository = mediaRepository;
            _storage = storage;
            _disk = disk;
            _logger = logger;
        }

        public async Task<object> UploadMedia(IFormFile file, Guid folderId, Guid userId)
        {
            EnsureAllowed(file);

            var folder = await _mediaRepository.FetchFolderByIdAsync(folderId);
            if (folder == null)
                throw new AppException("Dossier introuvable.", 404);
            if (!await _mediaRepository.CanEditFolderAsync(folder.Id, userId))
                throw new AppException("Vous ne pouvez pas modifier les médias de cet élément.", 403);

            using var _ = await _storage.LockAsync(userId);
            var path = await StoreAsync(file, Path.Combine(_env.ContentRootPath, "uploads", folder.Id.ToString()), userId, 0);
            return await _mediaRepository.CreateMediaFile(NewFile(file, path, userId, folder.Id));
        }

        private static void EnsureAllowed(IFormFile file)
        {
            if (file == null || file.Length == 0)
                throw new AppException("Fichier vide.");
            if (!MediaTypes.IsAllowed(file.ContentType))
                throw new AppException("Type de fichier non autorisé.", 400);
        }

        /// <summary>
        /// Writes the file (images re-encoded: EXIF and GPS dropped) and its thumbnail, then checks that what it really
        /// takes fits in the account; otherwise nothing stays on the disk. The caller holds the account's lock.
        /// </summary>
        private async Task<string> StoreAsync(IFormFile file, string directory, Guid userId, long freed)
        {
            _disk.EnsureRoom(file.Length);
            var isImage = file.ContentType.StartsWith("image/", StringComparison.OrdinalIgnoreCase);
            // Sounds and videos keep their size: refused before writing. An image may shrink: only refused here when nothing is left.
            await _storage.EnsureRoomAsync(userId, isImage ? 1 : file.Length, freed);

            Directory.CreateDirectory(directory);
            var path = Path.Combine(directory, $"{Guid.NewGuid()}{Path.GetExtension(file.FileName)}");
            try
            {
                if (isImage)
                {
                    await using var input = file.OpenReadStream();
                    await ImageProcessing.SaveUploadAsync(input, file.ContentType, path);
                    await ImageProcessing.CreateThumbnailAsync(path, StoredFile.ThumbnailPath(path));
                }
                else
                {
                    await using var stream = new FileStream(path, FileMode.Create);
                    await file.CopyToAsync(stream);
                }
                await _storage.EnsureRoomAsync(userId, StoredFile.SizeOnDisk(path), freed);
                return path;
            }
            catch
            {
                StoredFile.Delete(path);
                throw;
            }
        }

        private static MediaFile NewFile(IFormFile file, string path, Guid userId, Guid? folderId) => new()
        {
            Name = file.FileName,
            Path = path,
            MimeType = file.ContentType,
            Size = StoredFile.SizeOnDisk(path),
            FolderId = folderId,
            UploadedById = userId,
            // A linked file is in use at once; a folder's file is only there to be picked.
            IsActive = folderId == null,
        };

        private static string ValidFolderName(string? name)
        {
            var trimmed = (name ?? string.Empty).Trim();
            if (trimmed.Length == 0) throw new AppException("Le nom du dossier est obligatoire.", 400);
            if (trimmed.Length > 100) throw new AppException("Le nom ne doit pas dépasser 100 caractères.", 400);
            return trimmed;
        }

        public async Task<MediaFileDto> UploadAndLinkFile(IFormFile file, Guid entityId, string entityType, Guid userId)
        {
            EnsureAllowed(file);
            if (!await _mediaRepository.CanEditEntityAsync(entityType, entityId, userId))
                throw new AppException("Vous ne pouvez pas modifier les médias de cet élément.", 403);

            using var _ = await _storage.LockAsync(userId);
            // The file it replaces makes room, when it counts for the same account.
            var replaced = await _mediaRepository.FetchLinkedFileAsync(entityId, entityType);
            var freed = replaced?.File.UploadedById == userId ? replaced.File.Size : 0;
            var directory = Path.Combine(_env.ContentRootPath, "uploads", "links", entityType.ToLower(), entityId.ToString());
            var path = await StoreAsync(file, directory, userId, freed);

            if (replaced != null)
            {
                var oldPath = replaced.File.Path;
                await _mediaRepository.DeleteMediaLinkSingleFile(replaced);
                StoredFile.DeleteAll([oldPath], _logger);
            }

            var link = new MediaFileLink { TargetType = entityType, TargetId = entityId, File = NewFile(file, path, userId, null) };
            var createdFile = await _mediaRepository.CreateMediaSingleFile(link.File, link);
            return createdFile.ToMediaFileDto();
        }

        public async Task<MediaFileDto> FetchFile(Guid fileId, Guid userId)
        {
            if (!await _mediaRepository.CanAccessFileAsync(fileId, userId))
                throw new AppException("Accès refusé.", 403);

            MediaFile? media = await _mediaRepository.FetchMediaFile(fileId);
            if (media == null)
                throw new AppException("Fichier introuvable.", 404);

            if (!System.IO.File.Exists(media.Path))
                throw new AppException("Fichier absent du stockage.", 404);

            return media.ToMediaFileDto();
        }
        public async Task<MediaFolderDto> CreateFolder(Guid entityId, string entityType, string name, Guid userId, Guid? parentId)
        {
            name = ValidFolderName(name);

            // --- Création du dossier ---
            var folder = new MediaFolder
            {
                Name = name,
                CreatedById = userId,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };

            // Si parentId non vide => dossier enfant
            if (parentId != Guid.Empty && parentId !=null)
            {
                var parentFolder = await _mediaRepository.FetchFolderByIdAsync(parentId);
                if (parentFolder == null)
                    throw new AppException("Dossier parent introuvable.", 404);
                if (!await _mediaRepository.CanEditFolderAsync(parentFolder.Id, userId))
                    throw new AppException("Vous ne pouvez pas modifier les médias de cet élément.", 403);

                folder.ParentId = parentFolder.Id;
                // Pas de MediaLink ici, car c’est un sous-dossier
                var createdSubFolder = await _mediaRepository.CreateSubFolder(folder);
                return createdSubFolder.ToMediaFolderDto();
            }

            // Sinon dossier racine → lié à une entité, que l'utilisateur doit pouvoir modifier
            if (!await _mediaRepository.CanEditEntityAsync(entityType, entityId, userId))
                throw new AppException("Vous ne pouvez pas modifier les médias de cet élément.", 403);
            var link = new MediaLink
            {
                TargetType = entityType,
                TargetId = entityId,
                Folder = folder
            };

            var createdFolder = await _mediaRepository.CreateFolder(folder, link);
            return createdFolder.ToMediaFolderDto();
        }


        public async Task<ICollection<MediaFolderDto>> FetchAllFolderByEntity(Guid entityId, string entityType, Guid userId = default)
        {
            if (userId != Guid.Empty && !await _mediaRepository.CanAccessEntityAsync(entityType, entityId, userId))
                throw new AppException("Accès refusé.", 403);

            var dossiers = await _mediaRepository.FetchAllFolderByEntity(entityId, entityType);
            return dossiers.ToMediaFolderDtos();
        }
        public async Task RenameFolder(MediaFolderDto folder, Guid userId)
        {
            if (folder == null)
            {
                throw new AppException("Un fichier doit être fourni");
            }
            if (!await _mediaRepository.IsFolderCreatorAsync(folder.Id, userId))
            {
                throw new AppException("Seul le créateur du dossier peut le modifier.", 403);
            }
            var folderToRename = await _mediaRepository.FetchFolderByIdAsync(folder.Id);
            if (folderToRename == null)
            {
                throw new AppException("Aucun fichier trouvé", 404);
            }
            folderToRename.Name = ValidFolderName(folder.Name);
            await _mediaRepository.RenameFolder(folderToRename);
        }
       public async Task DeleteFolderRecursiveAsync(Guid folderId, Guid userId)
        {
            if (!await _mediaRepository.IsFolderCreatorAsync(folderId, userId))
                throw new AppException("Seul le créateur du dossier peut le supprimer.", 403);
            StoredFile.DeleteAll(await _mediaRepository.DeleteFolderRecursiveAsync(folderId), _logger);
        }

        public async Task ToggleResource(Guid fileId, Guid userId, bool isResource)
        {
            var file = await _mediaRepository.FetchMediaFile(fileId);
            if (file == null)
                throw new AppException("Fichier introuvable.", 404);
            if (file.UploadedById != userId)
                throw new AppException("Non autorisé.", 403);
            await _mediaRepository.ToggleResourceAsync(fileId, isResource);
        }

        public async Task<ICollection<MediaFileDto>> FetchResources(Guid userId, string? mimeTypeFilter)
        {
            var files = await _mediaRepository.FetchResourcesByUserAsync(userId, mimeTypeFilter);
            return files.ToMediaFileDtos();
        }

        public async Task DeleteMediaFile(Guid id, Guid userId)
        {
            if (!await _mediaRepository.IsFileUploaderAsync(id, userId))
                throw new AppException("Seul l'auteur du fichier peut le supprimer.", 403);
            MediaFile? file = await _mediaRepository.FetchMediaFile(id);
            if (file == null)
            {
                throw new AppException("Fichier introuvable.", 404);
            }

            await _mediaRepository.DeleteMediaFile(file);
            StoredFile.DeleteAll([file.Path], _logger);
        }
    }
}
