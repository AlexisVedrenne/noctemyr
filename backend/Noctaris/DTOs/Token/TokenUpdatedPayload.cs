namespace Noctaris.DTOs.Token
{
    public sealed class TokenUpdatedPayload
    {
        public string Id { get; set; } = string.Empty;
        public double PositionX { get; set; }
        public double PositionY { get; set; }
        public double Rotation { get; set; }
        public long Version { get; set; } // ou DateTime UpdatedAt
    }
}
