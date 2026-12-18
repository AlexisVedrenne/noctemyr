using System.Numerics;

namespace Noctaris.Entities
{
    public class Map
    {
        public Guid Id { get; set; }
        public string Name { get; set; }
        public string Description { get; set; }
        public int GridSize { get; set; }
        public bool ShowGrid { get; set; } = true;
        /// <summary>Weather is the same on every level: changing it on one level applies it to all.</summary>
        public bool SyncWeather { get; set; } = false;
        /// <summary>Day / night cycle (on/off, time, speed, vision) is the same on every level.</summary>
        public bool SyncDayNight { get; set; } = false;
        public ICollection<MapStage> Stages { get; set; } = new List<MapStage>();
        public Campaign Campaign { get; set; }
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
