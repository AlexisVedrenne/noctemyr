namespace Noctaris.Entities
{
    public class CharacterType
    {
        public Guid Id { get; set; }
        public string Name { get; set; }

        // Account that owns this type: each account manages its own and uses them in its campaigns.
        // Nullable in the database only for the types created before per-account types: they are
        // given to their owners at startup (CharacterTypeConversion); the code never writes null.
        public Guid? OwnerId { get; set; }
        public User? Owner { get; set; }

        /// <summary>Types a new account starts with (it may rename or delete them).</summary>
        public static readonly string[] DefaultNames = ["Personnage joueur", "PNJ", "Créature"];

        public static IEnumerable<CharacterType> DefaultsFor(User owner) =>
            DefaultNames.Select(name => new CharacterType { Id = Guid.NewGuid(), Name = name, Owner = owner });
        public ICollection<Character> Characters { get; set; } = new List<Character>();
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
