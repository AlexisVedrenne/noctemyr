using Noctaris.DTOs.Map;
using Noctaris.DTOs.Token;
using Noctaris.DTOs.World;
using Noctaris.Entities;

namespace Noctaris.Services.Sight
{
    /// <summary>What matters of a token to know who sees it, and what it sees.</summary>
    public sealed class SightToken
    {
        public Guid Id { get; init; }
        public Guid CharacterId { get; init; }
        public Guid? OwnerId { get; set; }
        public double X { get; set; }
        public double Y { get; set; }
        /// <summary>In cells; 0 = no vision set.</summary>
        public double VisionCells { get; set; }
        /// <summary>Lit token seen only from that close, in cells; 0 = no limit.</summary>
        public double LightCapCells { get; set; }

        public void Take(ICharacterSplitFields character, Guid? ownerId)
        {
            OwnerId = ownerId;
            VisionCells = character.VisionEnabled ? Math.Max(0, character.VisionRangeMeters) : 0;
            LightCapCells = character.LightEnabled ? Math.Max(0, character.LightVisibilityRange) : 0;
        }

        public static SightToken Of(TokenDto t)
        {
            var token = new SightToken { Id = t.Id, CharacterId = t.Character?.Id ?? Guid.Empty, X = t.PositionX, Y = t.PositionY };
            if (t.Character != null) token.Take(t.Character, t.Character.Owner?.Id);
            return token;
        }
    }

    public readonly record struct SightWall(double X1, double Y1, double X2, double Y2)
    {
        /// <summary>Solid walls and closed doors stop the sight; windows and invisible walls never do.</summary>
        public static bool Blocks(string type, bool isDoorOpen) => type switch
        {
            "window" or "invisible" => false,
            "door" => !isDoorOpen,
            _ => true,
        };
    }

    /// <summary>
    /// A level as the sight reads it, kept in memory while a player looks at it. The database stays the truth:
    /// this copy is loaded with the first player and follows every change (StageSight).
    /// </summary>
    public sealed class StageScene
    {
        public required Guid CampaignId { get; init; }
        public required double GridSize { get; init; }
        public required bool FogEnabled { get; init; }
        public Dictionary<Guid, SightToken> Tokens { get; init; } = [];
        /// <summary>Only the walls that stop the sight.</summary>
        public Dictionary<Guid, SightWall> Walls { get; init; } = [];

        public void SetWall(WallDto w)
        {
            if (SightWall.Blocks(w.Type, w.IsDoorOpen)) Walls[w.Id] = new SightWall(w.X1, w.Y1, w.X2, w.Y2);
            else Walls.Remove(w.Id);
        }

        /// <summary>
        /// Tokens a player gets, with their number ("Goblin 2") when their character has several on the level:
        /// the player's screen cannot count the ones it does not receive.
        /// </summary>
        public Dictionary<Guid, int?> VisibleTo(Guid userId)
        {
            var numbers = Numbers();
            return SightRules.VisibleTo(this, userId).ToDictionary(id => id, id => numbers.TryGetValue(id, out var n) ? n : (int?)null);
        }

        // Same order as the page (utils/tokenLabel.ts): by id, as text.
        private Dictionary<Guid, int> Numbers()
        {
            var numbers = new Dictionary<Guid, int>();
            foreach (var group in Tokens.Values.GroupBy(t => t.CharacterId).Where(g => g.Count() > 1))
            {
                var n = 0;
                foreach (var t in group.OrderBy(t => t.Id.ToString(), StringComparer.Ordinal)) numbers[t.Id] = ++n;
            }
            return numbers;
        }
    }
}
