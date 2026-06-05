namespace Noctaris.DTOs.Map
{
    public record StageSnapshotPayload(
        IEnumerable<TokenDto> Tokens,
        IEnumerable<WallDto> Walls,
        IEnumerable<LightSourceDto> Lights
    );
}
