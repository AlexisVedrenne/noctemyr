namespace Noctaris.DTOs.Combat
{
    public class JoinCombatDto
    {
        public Guid TokenId { get; set; }
        // The initiative is rolled by the server (a value sent here is ignored).
        public int? Initiative { get; set; }
    }
}
