namespace Noctaris.DTOs.Token
{
    public sealed class TokenUpdatedPayload
    {
        public Guid Id { get; set; }
        public float PositionX { get; set; }
        public float PositionY { get; set; }
        public float Rotation { get; set; }
    }
}
