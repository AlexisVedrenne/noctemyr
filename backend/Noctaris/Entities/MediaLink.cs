namespace Noctaris.Entities
{
    public class MediaLink
    {
        public Guid Id { get; set; }
        public string TargetType { get; set; } = null!;
        public Guid TargetId { get; set; }
        public Guid FolderId { get; set; }
        public MediaFolder Folder { get; set; } = null!;
    }

}
