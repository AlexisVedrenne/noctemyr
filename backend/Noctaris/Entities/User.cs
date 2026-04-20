namespace Noctaris.Entities
{
    public class User
    {
        // --- Identité ---
        public Guid Id { get; set; }

        // --- Informations ---
        public string Pseudo { get; set; }
        public string FirstName { get; set; }
        public string LastName { get; set; }
        public string Email { get; set; }
        public string Password { get; set; }

        // --- État ---
        public bool IsEnabled { get; set; } = true;

        // --- Relations ---
        public ICollection<Role> Roles { get; set; } 
        public ICollection<World> Worlds { get; set; }
        public ICollection<Campaign> Campaigns { get; set; }
        public ICollection<Character> Characters { get; set; }
        public MediaFile? Picture { get; set; }

        // --- Dates ---
        public DateTime LastLogin { get; set; }
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
