namespace Noctaris.DTOs.Map
{
    /// <summary>Content of a level. The cache keeps everything: a player gets their own view of the tokens (PlayersViews).</summary>
    public record StageSnapshotPayload(
        IEnumerable<TokenDto> Tokens,
        IEnumerable<WallDto> Walls,
        IEnumerable<LightSourceDto> Lights
    );
}
