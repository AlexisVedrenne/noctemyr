using System.Text.Json;
using Noctaris.DTOs.Map;
using StackExchange.Redis;

namespace Noctaris.Services.StageSnapshot
{
    public sealed class RedisStageSnapshotCache : IStageSnapshotCache
    {
        private static readonly TimeSpan Ttl = TimeSpan.FromHours(1);
        private static readonly JsonSerializerOptions JsonOpts = new()
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            // TokenDto -> Character -> Owner -> Characters -> Owner... : without this every SET failed
            // (logged as a warning) and the cache never held a stage with an owned token.
            ReferenceHandler = System.Text.Json.Serialization.ReferenceHandler.IgnoreCycles,
        };

        private readonly IDatabase _db;
        private readonly ILogger<RedisStageSnapshotCache> _logger;

        public RedisStageSnapshotCache(IConnectionMultiplexer redis, ILogger<RedisStageSnapshotCache> logger)
        {
            _db = redis.GetDatabase();
            _logger = logger;
        }

        private static RedisKey Key(string stageId) => $"snapshot:{stageId}";

        public bool Enabled => true;

        public async Task<StageSnapshotPayload?> GetAsync(string stageId)
        {
            try
            {
                var value = await _db.StringGetAsync(Key(stageId));
                if (value.IsNullOrEmpty) return null;
                return JsonSerializer.Deserialize<StageSnapshotPayload>((string)value!, JsonOpts);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Redis GET snapshot:{StageId} failed — falling back to DB", stageId);
                return null;
            }
        }

        public async Task SetAsync(string stageId, StageSnapshotPayload payload)
        {
            try
            {
                var json = JsonSerializer.Serialize(payload, JsonOpts);
                await _db.StringSetAsync(Key(stageId), json, Ttl);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Redis SET snapshot:{StageId} failed", stageId);
            }
        }

        public async Task InvalidateAsync(string stageId)
        {
            try
            {
                await _db.KeyDeleteAsync(Key(stageId));
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Redis DEL snapshot:{StageId} failed", stageId);
            }
        }
    }
}
