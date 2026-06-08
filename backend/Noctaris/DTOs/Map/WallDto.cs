namespace Noctaris.DTOs.Map
{
    public class WallDto
    {
        public Guid Id { get; set; }
        public Guid MapStageId { get; set; }
        public float X1 { get; set; }
        public float Y1 { get; set; }
        public float X2 { get; set; }
        public float Y2 { get; set; }
        public string Type { get; set; } = "solid";
        public bool IsDoorOpen { get; set; } = false;
        public bool IsDoorLocked { get; set; } = false;
        public string? SoundPreset { get; set; }
    }
}
