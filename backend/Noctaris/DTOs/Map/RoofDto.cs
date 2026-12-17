namespace Noctaris.DTOs.Map
{
    public class RoofDto
    {
        public Guid Id { get; set; }
        public Guid MapStageId { get; set; }
        public List<RoofPointDto> Points { get; set; } = new();
    }

    public class RoofPointDto
    {
        public float X { get; set; }
        public float Y { get; set; }
    }
}
