namespace Noctaris.Entities
{
    public class MediaFile
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = null!;
        public string Path { get; set; } = null!;
        public string MimeType { get; set; } = "application/octet-stream";
        public long Size { get; set; }
        public bool IsActive { get; set; } = false;
        public Guid? FolderId { get; set; }
        public MediaFolder? Folder { get; set; }
        public Guid UploadedById { get; set; }

        public bool IsResource { get; set; } = false;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
