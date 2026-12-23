namespace Noctaris.Entities
{
    public class Invitation
    {
        public Guid Id { get; set; }
        public string Token { get; set; }
        public string? Email { get; set; }
        public string AssignedRole { get; set; } = "Player";
        // Null = asked by the visitor (open registration), not created by an admin.
        public Guid? CreatedById { get; set; }
        public User? CreatedBy { get; set; }
        public bool Used { get; set; } = false;
        public DateTime ExpiresAt { get; set; }
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
