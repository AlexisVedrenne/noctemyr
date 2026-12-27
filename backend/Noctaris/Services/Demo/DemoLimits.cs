using System.Collections.Concurrent;
using System.Security.Claims;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Http.Features;
using Noctaris.Exceptions;

namespace Noctaris.Services.Demo
{
    /// <summary>
    /// What a visitor may write to a demo instance: they are anonymous and share its disk. Far above what playing needs,
    /// it stops a script from filling the database. Reading is not counted.
    /// </summary>
    public sealed class DemoLimits : IDisposable
    {
        private const long MaxBody = 2 * 1024 * 1024;
        private const long MaxTotal = 40 * 1024 * 1024;
        private readonly ConcurrentDictionary<Guid, long> _written = new();
        private readonly PartitionedRateLimiter<Guid> _writes = PartitionedRateLimiter.Create<Guid, Guid>(id =>
            RateLimitPartition.GetTokenBucketLimiter(id, _ => new TokenBucketRateLimiterOptions
            {
                TokenLimit = 150,
                TokensPerPeriod = 5,
                ReplenishmentPeriod = TimeSpan.FromSeconds(1),
                QueueLimit = 0,
            }));

        public void Check(HttpContext http)
        {
            var request = http.Request;
            if (HttpMethods.IsGet(request.Method) || HttpMethods.IsHead(request.Method) || HttpMethods.IsOptions(request.Method)) return;
            if (!IsVisitor(http.User, out var id)) return;

            var size = http.Features.Get<IHttpMaxRequestBodySizeFeature>();
            if (size is { IsReadOnly: false }) size.MaxRequestBodySize = MaxBody;
            // A length can be left out: counted as the most it may be.
            var length = request.ContentLength ?? (request.Headers.TransferEncoding.Count > 0 ? MaxBody : 0);
            if (length > MaxBody) throw new AppException("Envoi trop gros pour la démo.", 413);
            using var lease = _writes.AttemptAcquire(id);
            if (!lease.IsAcquired || _written.AddOrUpdate(id, length, (_, sum) => sum + length) > MaxTotal)
                throw new AppException("Trop d'actions d'un coup pour la démo. Attendez un instant.", 429);
        }

        public void Forget(IEnumerable<Guid> accounts)
        {
            foreach (var id in accounts) _written.TryRemove(id, out _);
        }

        public void Dispose() => _writes.Dispose();

        /// <summary>Neither the administrator nor the preparation of a table.</summary>
        public static bool IsVisitor(ClaimsPrincipal user, out Guid id) =>
            Guid.TryParse(user.FindFirstValue(ClaimTypes.NameIdentifier), out id)
            && !user.IsInRole("SuperAdmin") && !user.HasClaim(c => c.Type == NotInDemoAttribute.SetupClaim);
    }
}
