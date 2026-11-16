using Noctaris.DTOs.Map;

namespace Noctaris.Services.StageSnapshot
{
    public interface IStageSnapshotCache
    {
        Task<StageSnapshotPayload?> GetAsync(string stageId);
        Task SetAsync(string stageId, StageSnapshotPayload payload);
        Task InvalidateAsync(string stageId);
        /// <summary>False for the no-op cache: callers can skip work done only to invalidate.</summary>
        bool Enabled { get; }
    }
}
