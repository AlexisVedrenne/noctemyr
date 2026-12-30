using System.Collections.Concurrent;

namespace Noctaris.Services.Sight
{
    /// <summary>
    /// Levels players look at, in the memory of this server (one server per instance: several would need to share it).
    /// </summary>
    public sealed class StageSightState
    {
        public sealed class Viewer
        {
            public HashSet<string> Connections { get; } = [];
            /// <summary>Tokens this player's screens have, with the number sent.</summary>
            public Dictionary<Guid, int?> Known { get; set; } = [];
            /// <summary>
            /// Among those, the ones this player's own step has just hidden, and until when their screens keep them.
            /// </summary>
            public Dictionary<Guid, DateTime> Leaving { get; } = [];
        }

        public sealed class Stage
        {
            /// <summary>Held while the scene changes and the players are told: their screens get everything in order.</summary>
            public SemaphoreSlim Gate { get; } = new(1, 1);
            /// <summary>Null when no player looks at the level.</summary>
            public StageScene? Scene { get; set; }
            public Dictionary<Guid, Viewer> Viewers { get; } = [];
        }

        private readonly ConcurrentDictionary<Guid, Stage> _stages = new();

        public Stage Of(Guid stageId) => _stages.GetOrAdd(stageId, _ => new Stage());

        public bool IsKnown(Guid stageId) => _stages.ContainsKey(stageId);

        public List<Guid> WatchedIn(Guid campaignId)
            => _stages.Where(s => s.Value.Scene?.CampaignId == campaignId).Select(s => s.Key).ToList();
    }
}
