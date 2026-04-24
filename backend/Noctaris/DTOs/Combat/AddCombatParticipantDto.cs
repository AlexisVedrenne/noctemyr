namespace Noctaris.DTOs.Combat
{
    public class AddCombatParticipantDto
    {
        public Guid? CharacterId { get; set; }
        public string Name { get; set; } = string.Empty;
        public int Initiative { get; set; }
        public int CurrentHp { get; set; }
        public int MaxHp { get; set; }
        public bool HpVisible { get; set; } = true;
    }
}
