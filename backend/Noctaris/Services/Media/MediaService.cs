using AutoMapper;
using Microsoft.EntityFrameworkCore;
using Noctaris.DTOs.Media;
using Noctaris.Entities;
using Noctaris.Exceptions;
using Noctaris.Repositories.MediaRepo;
using SixLabors.ImageSharp;
using SixLabors.ImageSharp.Formats;
using SixLabors.ImageSharp.Formats.Jpeg;
using SixLabors.ImageSharp.Formats.Png;
using SixLabors.ImageSharp.Formats.Webp;
using SixLabors.ImageSharp.Processing;

namespace Noctaris.Services.MediaService
{
    public class MediaService : IMediaService
    {
        private static readonly HashSet<string> AllowedMimeTypes = new(StringComparer.OrdinalIgnoreCase)
        {
            "image/jpeg", "image/png", "image/webp", "image/gif",
            "audio/mpeg", "audio/ogg", "audio/wav", "audio/mp4",
            "video/mp4", "video/webm",
            "application/pdf"
        };

        private readonly IMapper _mapper;
        private readonly IWebHostEnvironment _env;
        private readonly IMediaRepository _mediaRepository;

        public MediaService(IWebHostEnvironment env, IMediaRepository mediaRepository, IMapper mapper)
        {
            _env = env;
            _mediaRepository = mediaRepository;
            _mapper = mapper;
        }




        public async Task<object> UploadMedia(IFormFile file, Guid folderId, Guid userId)
        {
            try
            {
                if (file == null || file.Length == 0)
                    throw new AppException("Fichier vide.");

                if (!AllowedMimeTypes.Contains(file.ContentType))
                    throw new AppException("Type de fichier non autorisé.", 400);

                var folder = await _mediaRepository.FetchFolderByIdAsync(folderId);
                if (folder == null)
                    throw new AppException("Dossier introuvable.");

                // --- Répertoires de stockage ---
                var uploadsDir = Path.Combine(_env.ContentRootPath, "uploads");
                var folderDir = Path.Combine(uploadsDir, folder.Id.ToString());
                Directory.CreateDirectory(folderDir);

                // --- Nom et chemin du fichier principal ---
                var fileName = $"{Guid.NewGuid()}{Path.GetExtension(file.FileName)}";
                var filePath = Path.Combine(folderDir, fileName);

                // --- Sauvegarde du fichier avec compression si image ---
                if (file.ContentType.StartsWith("image/", StringComparison.OrdinalIgnoreCase))
                {
                    using (var image = await Image.LoadAsync(file.OpenReadStream()))
                    {
                        IImageEncoder encoder = file.ContentType.ToLower() switch
                        {
                            "image/jpeg" => new JpegEncoder { Quality = 80 },
                            "image/png" => new PngEncoder { CompressionLevel = PngCompressionLevel.Level6 },
                            "image/webp" => new WebpEncoder { Quality = 80 },
                            _ => new PngEncoder()
                        };

                        await image.SaveAsync(filePath, encoder);
                    }
                }
                else
                {
                    await using var stream = new FileStream(filePath, FileMode.Create);
                    await file.CopyToAsync(stream);
                }


                // --- Génération du thumbnail si image ---
                if (file.ContentType.StartsWith("image/", StringComparison.OrdinalIgnoreCase))
                {
                    var ext = Path.GetExtension(filePath);
                    var baseName = Path.GetFileNameWithoutExtension(filePath);
                    var thumbPath = Path.Combine(folderDir, $"{baseName}_thumbnail{ext}");

                    using (var image = await Image.LoadAsync(filePath))
                    {
                        image.Mutate(x => x.Resize(new ResizeOptions
                        {
                            Size = new Size(400, 0), // largeur max 400px, hauteur auto
                            Mode = ResizeMode.Max
                        }));

                        await image.SaveAsync(thumbPath);
                    }
                }

                // --- Enregistrement en base ---
                var mediaFile = new MediaFile
                {
                    Name = file.FileName,
                    Path = filePath,
                    MimeType = file.ContentType,
                    Size = file.Length,
                    FolderId = folder.Id,
                    UploadedById = userId,
                    IsActive = false
                };

                return await _mediaRepository.CreateMediaFile(mediaFile);
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible d'upload le fichier.", ex);
            }
        }

        // --- Helper pour choisir l’encodeur selon le MIME ---
        private static IImageEncoder GetEncoder(string mime)
        {
            return mime switch
            {
                "image/jpeg" => new JpegEncoder(),
                "image/png" => new PngEncoder(),
                "image/webp" => new WebpEncoder(),
                _ => new PngEncoder()
            };
        }



        public async Task<MediaFileDto> UploadAndLinkFile(IFormFile file, Guid entityId, string entityType, Guid userId)
            {
                try
                {
                    if (file == null || file.Length == 0)
                        throw new AppException("Fichier vide.");

                    if (!AllowedMimeTypes.Contains(file.ContentType))
                        throw new AppException("Type de fichier non autorisé.", 400);

                    // --- Répertoire de destination ---
                    var uploadsDir = Path.Combine(_env.ContentRootPath, "uploads", "links", entityType.ToLower(), entityId.ToString());
                    Directory.CreateDirectory(uploadsDir);

                    // --- Nom et chemin du fichier principal ---
                    var fileName = $"{Guid.NewGuid()}{Path.GetExtension(file.FileName)}";
                    var filePath = Path.Combine(uploadsDir, fileName);

                    // --- Sauvegarde du fichier ---
                    await using (var stream = new FileStream(filePath, FileMode.Create))
                        await file.CopyToAsync(stream);

                    // --- Si c’est une image : créer un thumbnail automatiquement ---
                    if (file.ContentType.StartsWith("image/", StringComparison.OrdinalIgnoreCase))
                    {
                        var ext = Path.GetExtension(filePath);
                        var baseName = Path.GetFileNameWithoutExtension(filePath);
                        var thumbPath = Path.Combine(uploadsDir, $"{baseName}_thumbnail{ext}");

                        using (var image = await Image.LoadAsync(filePath))
                        {
                            image.Mutate(x => x.Resize(new ResizeOptions
                            {
                                Size = new Size(400, 0), // largeur max 400px
                                Mode = ResizeMode.Max
                            }));
                            await image.SaveAsync(thumbPath);
                        }
                    }

                    // --- Création du MediaFile ---
                    var mediaFile = new MediaFile
                    {
                        Name = file.FileName,
                        Path = filePath,
                        MimeType = file.ContentType,
                        Size = file.Length,
                        UploadedById = userId,
                        IsActive = true
                    };

                    // --- Lien entre fichier et entité ---
                    var link = new MediaFileLink
                    {
                        TargetType = entityType,
                        TargetId = entityId,
                        File = mediaFile
                    };

                    // --- Suppression de l'ancien fichier lié s'il existe ---
                    var existingLink = await _mediaRepository.FetchLinkedFileAsync(entityId, entityType);
                    if (existingLink != null)
                    {
                        await DeleteFile(existingLink.File.Path);

                        // Supprimer aussi l'ancien thumbnail s’il existe
                        var oldPath = existingLink.File.Path;
                        var oldThumbPath = Path.Combine(
                            Path.GetDirectoryName(oldPath)!,
                            $"{Path.GetFileNameWithoutExtension(oldPath)}_thumbnail{Path.GetExtension(oldPath)}"
                        );
                        if (System.IO.File.Exists(oldThumbPath))
                            System.IO.File.Delete(oldThumbPath);

                        await _mediaRepository.DeleteMediaLinkSingleFile(existingLink);
                    }

                    // --- Enregistrement final ---
                    var createdFile = await _mediaRepository.CreateMediaSingleFile(mediaFile, link);
                    return _mapper.Map<MediaFileDto>(createdFile);
                }
                catch (AppException)
                {
                    throw;
                }
                catch (Exception ex)
                {
                    throw new Exception("Impossible d'uploader le média lié.", ex);
                }
            }

    private Task DeleteFile(string path)
        {
            try
            {
                if (File.Exists(path))
                    File.Delete(path);
            }
            catch (Exception e)
            {
                throw new Exception("Impossible de supprimé le fichier", e);
            }
            return Task.CompletedTask;
        }

        public async Task<MediaFileDto> FetchFile(Guid fileId, Guid userId)
        {
            try
            {
                if (!await _mediaRepository.CanAccessFileAsync(fileId, userId))
                    throw new AppException("Accès refusé.", 403);

                MediaFile? media = await _mediaRepository.FetchMediaFile(fileId);
                if (media == null)
                    throw new AppException("Fichier introuvable.", 404);

                if (!System.IO.File.Exists(media.Path))
                    throw new AppException("Fichier absent du stockage.", 404);

                return _mapper.Map<MediaFileDto>(media);
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer le fichier.", ex);
            }
        }
        public async Task<MediaFolderDto> CreateFolder(Guid entityId, string entityType, string name, Guid userId, Guid? parentId)
        {
            try
            {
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
                        throw new AppException("Dossier parent introuvable.");

                    folder.ParentId = parentFolder.Id;
                    // Pas de MediaLink ici, car c’est un sous-dossier
                    var createdSubFolder = await _mediaRepository.CreateSubFolder(folder);
                    return _mapper.Map<MediaFolderDto>(createdSubFolder);
                }

                // Sinon dossier racine → lié à une entité
                var link = new MediaLink
                {
                    TargetType = entityType,
                    TargetId = entityId,
                    Folder = folder
                };

                var createdFolder = await _mediaRepository.CreateFolder(folder, link);
                return _mapper.Map<MediaFolderDto>(createdFolder);
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de créer le dossier.", ex);
            }
        }


        public async Task<ICollection<MediaFolderDto>> FetchAllFolderByEntity(Guid entityId, string entityType, Guid userId = default)
        {
            try
            {
                if (userId != Guid.Empty && !await _mediaRepository.CanAccessEntityAsync(entityType, entityId, userId))
                    throw new AppException("Accès refusé.", 403);

                var dossiers = await _mediaRepository.FetchAllFolderByEntity(entityId, entityType);
                return _mapper.Map<ICollection<MediaFolderDto>>(dossiers);
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de récupérer les dossiers.", ex);
            }
        }
        public async Task RenameFolder(MediaFolderDto folder, Guid userId)
        {
            try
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
                folderToRename.Name = folder.Name;
                await _mediaRepository.RenameFolder(folderToRename);
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de renomer le fichier.", ex);
            }
        }
       public async Task DeleteFolderRecursiveAsync(Guid folderId, Guid userId)
        {
            if (!await _mediaRepository.IsFolderCreatorAsync(folderId, userId))
                throw new AppException("Seul le créateur du dossier peut le supprimer.", 403);
            await DeleteFolderRecursiveUncheckedAsync(folderId);
        }

       public async Task DeleteFolderRecursiveUncheckedAsync(Guid folderId)
        {
            try
            {
               await _mediaRepository.DeleteFolderRecursiveAsync(folderId);
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de renomer le fichier.", ex);
            }
        }

        public async Task ToggleResource(Guid fileId, Guid userId, bool isResource)
        {
            try
            {
                var file = await _mediaRepository.FetchMediaFile(fileId);
                if (file == null)
                    throw new AppException("Fichier introuvable.", 404);
                if (file.UploadedById != userId)
                    throw new AppException("Non autorisé.", 403);
                await _mediaRepository.ToggleResourceAsync(fileId, isResource);
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de modifier le statut ressource.", ex); }
        }

        public async Task<ICollection<MediaFileDto>> FetchResources(Guid userId, string? mimeTypeFilter)
        {
            try
            {
                var files = await _mediaRepository.FetchResourcesByUserAsync(userId, mimeTypeFilter);
                return _mapper.Map<ICollection<MediaFileDto>>(files);
            }
            catch (AppException) { throw; }
            catch (Exception ex) { throw new Exception("Impossible de récupérer les ressources.", ex); }
        }

        public async Task DeleteMediaFile(Guid id, Guid userId)
        {
            try
            {
                if (!await _mediaRepository.IsFileUploaderAsync(id, userId))
                    throw new AppException("Seul l'auteur du fichier peut le supprimer.", 403);
                MediaFile? file = await _mediaRepository.FetchMediaFile(id);
                if (file == null)
                {
                    throw new AppException("Fichier introuvable.", 404);
                }

                // Suppression physique si le fichier existe (non bloquant s'il est absent)
                if (System.IO.File.Exists(file.Path))
                {
                    System.IO.File.Delete(file.Path);

                    var thumbPath = Path.Combine(
                        Path.GetDirectoryName(file.Path)!,
                        $"{Path.GetFileNameWithoutExtension(file.Path)}_thumbnail{Path.GetExtension(file.Path)}"
                    );
                    if (System.IO.File.Exists(thumbPath))
                        System.IO.File.Delete(thumbPath);
                }

                await _mediaRepository.DeleteMediaFile(file);
            }
            catch (AppException)
            {
                throw;
            }
            catch (Exception ex)
            {
                throw new Exception("Impossible de supprimer le fichier.", ex);
            }
        }
    }
}
