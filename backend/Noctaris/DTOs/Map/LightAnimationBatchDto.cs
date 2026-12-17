namespace Noctaris.DTOs.Map
{
    /// <summary>Animations given to many lights of a map at once (lights placed before animations existed).</summary>
    public class LightAnimationBatchDto
    {
        public List<LightAnimationChangeDto> Items { get; set; } = new();
    }

    public class LightAnimationChangeDto
    {
        public Guid LightId { get; set; }
        public string Animation { get; set; } = "none";
        public float AnimationSpeed { get; set; } = 0.5f;
        public float AnimationIntensity { get; set; } = 0.5f;
    }
}
