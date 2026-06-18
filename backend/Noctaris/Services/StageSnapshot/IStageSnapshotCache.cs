using Noctaris.DTOs.Map;

namespace Noctaris.Services.StageSnapshot
{
    public interface IStageSnapshotCache
    {
        Task<StageSnapshotPayload?> GetAsync(string stageId);
        Task SetAsync(string stageId, StageSnapshotPayload payload);
        Task InvalidateAsync(string stageId);
    }
}
