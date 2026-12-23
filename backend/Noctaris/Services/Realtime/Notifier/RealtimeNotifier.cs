using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Hubs;
using Noctaris.Services.StageSnapshot;

namespace Noctaris.Services.Realtime
{
    /// <summary>
    /// Sends the changes of a game to the open screens. One file per domain (<c>RealtimeNotifier.Tokens.cs</c>…),
    /// this one keeps what they share.
    /// </summary>
    public sealed partial class RealtimeNotifier : IRealtimeNotifier
    {
        private readonly IHubContext<GameHub, IGameClient> _hub;
        private readonly IStageSnapshotCache _snapshotCache;
        private readonly NoctarisContext _context;

        // Rule: every event that changes something inside StageSnapshotPayload (tokens with their
        // character and conditions, walls, lights) must invalidate the cached snapshot of that stage.
        public RealtimeNotifier(IHubContext<GameHub, IGameClient> hub, IStageSnapshotCache snapshotCache, NoctarisContext context)
        {
            _hub = hub;
            _snapshotCache = snapshotCache;
            _context = context;
        }

        // A character is embedded in each of its tokens: drop the snapshots of every stage of the campaign
        // (also works after a delete, when its tokens are already gone).
        private async Task InvalidateCampaignStagesAsync(string campaignId)
        {
            if (!_snapshotCache.Enabled || !Guid.TryParse(campaignId, out var id)) return;
            var stageIds = await _context.MapStages
                .Where(s => s.Map.Campaign.Id == id)
                .Select(s => s.Id)
                .ToListAsync();
            foreach (var stageId in stageIds)
                await _snapshotCache.InvalidateAsync(stageId.ToString());
        }

        private static string GroupName(string label, string stageId) => $"{label}:{stageId}";

        public async Task InvalidateStageSnapshotsAsync(IEnumerable<string> stageIds)
        {
            foreach (var stageId in stageIds)
                await _snapshotCache.InvalidateAsync(stageId);
        }
    }
}
