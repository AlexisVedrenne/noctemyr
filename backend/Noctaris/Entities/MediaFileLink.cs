namespace Noctaris.Entities
{
    public class MediaFileLink
    {
        public Guid Id { get; set; }

        public string TargetType { get; set; } = null!;
        public Guid TargetId { get; set; }

        public Guid FileId { get; set; }
        public MediaFile File { get; set; } = null!;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
