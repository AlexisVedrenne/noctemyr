namespace Noctaris.DTOs.Encounter
{
    public class CreateEncounterTemplateDto
    {
        public string Name { get; set; } = string.Empty;
        public List<CreateEncounterTemplateEntryDto> Entries { get; set; } = new();
    }

    public class CreateEncounterTemplateEntryDto
    {
        public Guid CharacterId { get; set; }
        public float OffsetX { get; set; } = 0;
        public float OffsetY { get; set; } = 0;
        public int Count { get; set; } = 1;
    }
}
