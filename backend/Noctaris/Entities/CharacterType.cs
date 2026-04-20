namespace Noctaris.Entities
{
    public class CharacterType
    {
        public Guid Id { get; set; }
        public string Name { get; set; }
        public ICollection<Character> Characters { get; set; }
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
