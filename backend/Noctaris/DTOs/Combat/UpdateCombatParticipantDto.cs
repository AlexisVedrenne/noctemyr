namespace Noctaris.DTOs.Combat
{
    public class UpdateCombatParticipantDto
    {
        public string? Name { get; set; }
        public int? Initiative { get; set; }
        public int? CurrentHp { get; set; }
        public int? MaxHp { get; set; }
        public bool? HpVisible { get; set; }
        public int? Order { get; set; }
    }
}
