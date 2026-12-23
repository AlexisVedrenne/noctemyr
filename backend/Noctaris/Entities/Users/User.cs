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

        // --- Stockage ---
        // Limit of this account in MB (0 = no limit); null = the instance's limit.
        public int? StorageLimitMb { get; set; }

        // --- Relations ---
        public ICollection<Role> Roles { get; set; } = new List<Role>();
        public ICollection<World> Worlds { get; set; } = new List<World>();
        public ICollection<Campaign> Campaigns { get; set; } = new List<Campaign>();
        public ICollection<Character> Characters { get; set; } = new List<Character>();
        public MediaFile? Picture { get; set; }

        // --- Dates ---
        public DateTime LastLogin { get; set; }
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
