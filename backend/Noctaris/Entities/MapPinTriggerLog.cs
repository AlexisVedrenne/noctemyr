namespace Noctaris.Entities
{
    public class MapPinTriggerLog
    {
        public Guid Id { get; set; }
        public Guid MapPinId { get; set; }
        public MapPin MapPin { get; set; } = null!;
        public Guid UserId { get; set; }
        public User User { get; set; } = null!;
        public int TriggerCount { get; set; } = 0;
        public DateTime LastTriggeredAt { get; set; } = DateTime.UtcNow;
    }
}
