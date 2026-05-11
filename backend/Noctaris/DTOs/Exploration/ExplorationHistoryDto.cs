namespace Noctaris.DTOs.Exploration
{
    public class ExplorationPointDto
    {
        public double X { get; set; }
        public double Y { get; set; }
    }

    public class ExplorationCircleDto
    {
        public double CenterX { get; set; }
        public double CenterY { get; set; }
        public double Radius { get; set; }
        public double StartRadians { get; set; }
        public double EndRadians { get; set; }
        public int OrderIndex { get; set; }
        public List<ExplorationPointDto>? PolygonPoints { get; set; }
    }

    public class ExplorationHistoryDto
    {
        public Guid? Id { get; set; }
        public Guid CharacterId { get; set; }
        public Guid MapStageId { get; set; }
        public List<ExplorationCircleDto> ExplorationCircles { get; set; } = new();
        public DateTime UpdatedAt { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}
