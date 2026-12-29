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

        /// <summary>
        /// Types a new account starts with, named in the language of whoever creates it. They are the
        /// account's own from then on: it may rename or delete them, and they are never translated.
        /// </summary>
        private static readonly string[] FrenchNames = ["Personnage joueur", "PNJ", "Créature"];
        private static readonly string[] EnglishNames = ["Player character", "NPC", "Creature"];

        public static IEnumerable<CharacterType> DefaultsFor(User owner, bool english = false) =>
            (english ? EnglishNames : FrenchNames).Select(name => new CharacterType { Id = Guid.NewGuid(), Name = name, Owner = owner });
        public ICollection<Character> Characters { get; set; } = new List<Character>();
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
