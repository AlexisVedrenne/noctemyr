using Noctaris.DTOs.User;

namespace Noctaris.DTOs.Media
{
    public class MediaFileDto
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = null!;
        public string Path { get; set; } = null!;
        public string? MimeType { get; set; }
        public long Size { get; set; }
        public bool IsActive { get; set; } = false;
        public bool IsResource { get; set; } = false;
        public Guid? FolderId { get; set; }
        public Guid UploadedById { get; set; }
        public UserDto? UploadedBy { get; set; } = null!;

        public DateTime CreatedAt { get; set; }
    }
}
