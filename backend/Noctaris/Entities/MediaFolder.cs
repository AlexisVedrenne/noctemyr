namespace Noctaris.Entities
{
    public class MediaFolder
    {
        public Guid Id { get; set; }

        public string Name { get; set; } = null!;

        public Guid? ParentId { get; set; }
        public MediaFolder? Parent { get; set; }

        public ICollection<MediaFolder> SubFolders { get; set; } = new List<MediaFolder>();
        public ICollection<MediaFile> Files { get; set; } = new List<MediaFile>();

        public Guid CreatedById { get; set; }
        public User CreatedBy { get; set; } = null!;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
