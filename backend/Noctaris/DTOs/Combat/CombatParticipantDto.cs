namespace Noctaris.DTOs.Combat
{
    public class CombatParticipantDto
    {
        public Guid Id { get; set; }
        public Guid CombatSessionId { get; set; }
        public Guid? TokenId { get; set; }
        public Guid? CharacterId { get; set; }
        public string Name { get; set; } = string.Empty;
        public int Initiative { get; set; }
        public int CurrentHp { get; set; }
        public int MaxHp { get; set; }
        public bool HpVisible { get; set; }
        public int Order { get; set; }
    }
}
