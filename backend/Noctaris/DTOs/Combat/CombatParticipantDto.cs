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
        /// <summary>Players only, a boss whose HP are hidden: the share its bar shows, even when its token is out of sight.</summary>
        public int? HpPercent { get; set; }
        public int Order { get; set; }
    }
}
