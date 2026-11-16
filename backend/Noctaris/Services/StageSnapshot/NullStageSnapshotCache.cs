using Noctaris.DTOs.Map;

namespace Noctaris.Services.StageSnapshot
{
    public sealed class NullStageSnapshotCache : IStageSnapshotCache
    {
        public Task<StageSnapshotPayload?> GetAsync(string stageId) => Task.FromResult<StageSnapshotPayload?>(null);
        public Task SetAsync(string stageId, StageSnapshotPayload payload) => Task.CompletedTask;
        public Task InvalidateAsync(string stageId) => Task.CompletedTask;
        public bool Enabled => false;
    }
}
