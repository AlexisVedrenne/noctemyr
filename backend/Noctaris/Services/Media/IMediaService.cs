using Microsoft.AspNetCore.Mvc;
using Noctaris.DTOs.Media;

namespace Noctaris.Services.MediaService
{
    public interface IMediaService
    {
        Task<Object> UploadMedia(IFormFile file, Guid folderId, Guid userId);
        Task<MediaFileDto> FetchFile(Guid fileId, Guid userId);
        Task<MediaFolderDto> CreateFolder(Guid entityId, string entityType, string name, Guid userId, Guid? parentId);
        Task<ICollection<MediaFolderDto>> FetchAllFolderByEntity(Guid entityId, string entityType, Guid userId = default);
        Task<MediaFileDto> UploadAndLinkFile(IFormFile file, Guid entityId, string entityType, Guid userId);
        Task RenameFolder (MediaFolderDto folder, Guid userId);
        Task DeleteFolderRecursiveAsync(Guid folderId, Guid userId);
        /// <summary>Internal cleanup (e.g. map deletion) — caller must already have authorized the operation.</summary>
        Task DeleteFolderRecursiveUncheckedAsync(Guid folderId);
        Task DeleteMediaFile(Guid id, Guid userId);
        Task ToggleResource(Guid fileId, Guid userId, bool isResource);
        Task<ICollection<MediaFileDto>> FetchResources(Guid userId, string? mimeTypeFilter);
    }
}
