namespace Noctaris.Entities
{
    /// <summary>
    /// A covered area of a stage (drawn by the GM): under it, no rain, snow, dust or leaves.
    /// Invisible to the players; a polygon in stage pixels.
    /// </summary>
    public class Roof
    {
        public Guid Id { get; set; }
        public Guid MapStageId { get; set; }
        public MapStage MapStage { get; set; } = null!;
        /// <summary>Corners of the polygon in order (3 to 64), stored as JSON.</summary>
        public List<RoofPoint> Points { get; set; } = new();
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }

    public class RoofPoint
    {
        public float X { get; set; }
        public float Y { get; set; }
    }
}
