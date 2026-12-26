namespace Noctaris.DTOs.MapPin
{
    /// <summary>What a player just did on the level: a token that moved, or a click on the map.</summary>
    public class RevealMapPinsDto
    {
        public Guid? TokenId { get; set; }
        public float? X { get; set; }
        public float? Y { get; set; }
    }
}
