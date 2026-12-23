using Microsoft.AspNetCore.Mvc;
using Noctaris.Entities;

namespace Noctaris.Repositories.MediaRepo
{
    public interface IMediaRepository
    {
        Task<MediaFolder?> FetchFolderByIdAsync(Guid? id);
        Task<Object> CreateMediaFile(MediaFile mediaFile);
        Task<MediaFile?> FetchMediaFile(Guid id);
        Task<MediaFolder> CreateFolder(MediaFolder folder, MediaLink link);
        Task<ICollection<MediaFolder>> FetchAllFolderByEntity(Guid entityId, string entityType);
        Task<MediaFolder> CreateSubFolder(MediaFolder folder);
        Task<MediaFile> CreateMediaSingleFile(MediaFile file, MediaFileLink link);
        Task<MediaFile?> GetLinkedMediaAsync(Guid entityId, string entityType);
        Task LoadLinkedMediaAsync<TEntity>(IEnumerable<TEntity> entities,string entityType,Action<TEntity, MediaFile?> assign)where TEntity : class;
        Task<MediaFileLink?> FetchLinkedFileAsync(Guid entityId, string entityType);
        Task DeleteMediaLinkSingleFile(MediaFileLink link);
        Task RenameFolder(MediaFolder folder);
        /// <summary>Deletes the folder and everything in it; returns the paths of the files to delete from the disk.</summary>
        Task<List<string>> DeleteFolderRecursiveAsync(Guid folderId);
        Task DeleteMediaFile(MediaFile file);
        Task<ICollection<MediaFile>> FetchFilesByFolderIdAsync(Guid folderId);
        Task ToggleResourceAsync(Guid fileId, bool isResource);
        Task<ICollection<MediaFile>> FetchResourcesByUserAsync(Guid userId, string? mimeTypePrefix);
        Task<bool> CanAccessFileAsync(Guid fileId, Guid userId);
        Task<bool> IsFolderCreatorAsync(Guid folderId, Guid userId);
        Task<bool> IsFileUploaderAsync(Guid fileId, Guid userId);
        Task<bool> CanAccessEntityAsync(string entityType, Guid entityId, Guid userId);
        /// <summary>May the user add media to this item (GM of its campaign, world owner, owner of a character)?</summary>
        Task<bool> CanEditEntityAsync(string entityType, Guid entityId, Guid userId);
        /// <summary>May the user add files or subfolders to this folder (rights on the item its root folder belongs to)?</summary>
        Task<bool> CanEditFolderAsync(Guid folderId, Guid userId);
    }
    
}
