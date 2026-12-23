using System.Security.Claims;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Noctaris.Services.Storage
{
    /// <summary>
    /// Checked before the body is read: it is first written to a temporary file, on the same disk. Refuses what the disk
    /// cannot take and, with <see cref="WithinAccount"/> (requests without a fixed size limit), what the account cannot.
    /// </summary>
    [AttributeUsage(AttributeTargets.Method)]
    public sealed class UploadRoomAttribute : Attribute, IAsyncResourceFilter
    {
        /// <summary>An archive also holds its descriptions (walls, lights...).</summary>
        private const long ArchiveMargin = 10 * StorageSize.Mb;

        public bool WithinAccount { get; set; }

        public async Task OnResourceExecutionAsync(ResourceExecutingContext context, ResourceExecutionDelegate next)
        {
            var http = context.HttpContext;
            var disk = http.RequestServices.GetRequiredService<IDiskSpace>();
            var length = http.Request.ContentLength ?? 0;
            disk.EnsureRoom(length);

            if (WithinAccount)
            {
                var storage = http.RequestServices.GetRequiredService<IAccountStorage>();
                var userId = Guid.Parse(http.User.FindFirstValue(ClaimTypes.NameIdentifier)!);
                await storage.EnsureRoomAsync(userId, length - ArchiveMargin);

                // A length can be left out: the server then stops reading at this size.
                var room = await storage.GetRoomAsync(userId) is long left ? Math.Min(left + ArchiveMargin, disk.RoomBytes) : disk.RoomBytes;
                var limit = http.Features.Get<IHttpMaxRequestBodySizeFeature>();
                if (limit is { IsReadOnly: false }) limit.MaxRequestBodySize = room;
            }
            await next();
        }
    }
}
