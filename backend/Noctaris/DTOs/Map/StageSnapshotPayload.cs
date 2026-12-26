using Noctaris.Services.CharacterService;

namespace Noctaris.DTOs.Map
{
    public record StageSnapshotPayload(
        IEnumerable<TokenDto> Tokens,
        IEnumerable<WallDto> Walls,
        IEnumerable<LightSourceDto> Lights
    )
    {
        /// <summary>The cache keeps everything: each caller gets their own view of it.</summary>
        public StageSnapshotPayload ForViewer(bool isGameMaster) => this with { Tokens = HiddenNames.ForViewer(Tokens, isGameMaster) };
    }
}
