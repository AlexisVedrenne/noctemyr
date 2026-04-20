using System.Numerics;

namespace Noctaris.Entities
{
    public class Map
    {
        public Guid Id { get; set; }
        public string Name { get; set; }
        public string Description { get; set; }
        public int GridSize { get; set; }
        public ICollection<MapStage> Stages { get; set; }
        public Campaign Campaign { get; set; }
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
