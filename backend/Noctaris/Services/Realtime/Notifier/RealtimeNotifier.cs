using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using Noctaris.Data;
using Noctaris.Hubs;
using Noctaris.Services.CharacterService;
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
        private readonly PlayersViews _playersViews;

        // Rule: every event that changes something inside StageSnapshotPayload (tokens with their
        // character and conditions, walls, lights) must invalidate the cached snapshot of that stage.
        public RealtimeNotifier(IHubContext<GameHub, IGameClient> hub, IStageSnapshotCache snapshotCache, NoctarisContext context, PlayersViews playersViews)
        {
            _playersViews = playersViews;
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

        // Something is hidden from the players: the GMs get the full data, the players' group their view
        // (never the common group). No players' view = everyone gets the same.
        private static Task Split<T>(T full, T? playersView, IGameClient everyone, IGameClient gms, IGameClient players, Func<IGameClient, T, Task> send) where T : class
            => playersView is null ? send(everyone, full) : Task.WhenAll(send(gms, full), send(players, playersView));

        private Task ToCampaignSplit<T>(string id, T full, T? playersView, Func<IGameClient, T, Task> send) where T : class
            => Split(full, playersView, _hub.Clients.Group(HubGroups.Campaign(id)), _hub.Clients.Group(HubGroups.CampaignGm(id)),
                _hub.Clients.Group(HubGroups.CampaignPlayers(id)), send);

        private Task ToStageSplit<T>(string id, T full, T? playersView, Func<IGameClient, T, Task> send) where T : class
            => Split(full, playersView, _hub.Clients.Group(HubGroups.Stage(id)), _hub.Clients.Group(HubGroups.StageGm(id)),
                _hub.Clients.Group(HubGroups.StagePlayers(id)), send);

        private static string GroupName(string label, string stageId) => $"{label}:{stageId}";

        public async Task InvalidateStageSnapshotsAsync(IEnumerable<string> stageIds)
        {
            foreach (var stageId in stageIds)
                await _snapshotCache.InvalidateAsync(stageId);
        }
    }
}
