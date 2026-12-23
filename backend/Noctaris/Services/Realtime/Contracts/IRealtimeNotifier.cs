namespace Noctaris.Services.Realtime
{
    /// <summary>Sends the changes of a game to the open screens. One file per domain, like its implementation.</summary>
    public partial interface IRealtimeNotifier
    {
        /// <summary>Drops cached stage snapshots whose content changed without a per-token event (condition definition edited).</summary>
        Task InvalidateStageSnapshotsAsync(IEnumerable<string> stageIds);
    }
}
