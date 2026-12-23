namespace Noctaris.Entities
{
    public class EncounterTemplateEntry
    {
        public Guid Id { get; set; }
        public Guid TemplateId { get; set; }
        public EncounterTemplate Template { get; set; } = null!;
        public Guid CharacterId { get; set; }
        public Character Character { get; set; } = null!;
        public float OffsetX { get; set; } = 0;
        public float OffsetY { get; set; } = 0;
        public int Count { get; set; } = 1;
    }
}
