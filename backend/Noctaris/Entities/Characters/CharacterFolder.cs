namespace Noctaris.Entities
{
    public class CharacterFolder
    {
        public Guid Id { get; set; }

        public Guid CampaignId { get; set; }
        public Campaign Campaign { get; set; } = null!;

        public string Name { get; set; } = string.Empty;

        // Imbrication en cascade (null = racine)
        public Guid? ParentFolderId { get; set; }
        public CharacterFolder? ParentFolder { get; set; }
        public ICollection<CharacterFolder>? SubFolders { get; set; } = new List<CharacterFolder>();

        public ICollection<Character>? Characters { get; set; } = new List<Character>();

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
