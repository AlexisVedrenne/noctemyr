using System.ComponentModel.DataAnnotations;
using Noctaris.DTOs.Map;
using Noctaris.DTOs.User;
using Noctaris.DTOs.World;
using Noctaris.Entities;

namespace Noctaris.DTOs.Media
{
    public class MediaFolderDto
    {
        public Guid Id { get; set; }

        [Required]
        [StringLength(255, MinimumLength = 1)]
        public string Name { get; set; } = null!;

        public Guid? ParentId { get; set; }
        public MediaFolderDto? Parent { get; set; }
        public ICollection<MediaFolderDto>? SubFolders { get; set; }
        public ICollection<MediaFileDto>? Files { get; set; }
        public Guid CreatedById { get; set; }
        public UserDto? CreatedBy { get; set; } = null!;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
