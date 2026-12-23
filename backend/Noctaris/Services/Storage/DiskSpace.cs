using Noctaris.Exceptions;

namespace Noctaris.Services.Storage
{
    public interface IDiskSpace
    {
        long FreeBytes { get; }
        long ReserveBytes { get; }

        /// <summary>What uploads may still take: the free space minus the reserve.</summary>
        long RoomBytes { get; }

        /// <summary>Refuses (507) what would eat into the reserve.</summary>
        void EnsureRoom(long bytes);
    }

    /// <summary>
    /// Free space of the disk holding the uploads. Uploads stop before it is full (Storage:ReserveMb, 2 GB by default):
    /// the database usually lives on the same disk and stops working without room.
    /// </summary>
    public class DiskSpace : IDiskSpace
    {
        private const int DefaultReserveMb = 2048;
        private readonly DriveInfo _drive;

        public DiskSpace(IWebHostEnvironment env, IConfiguration configuration)
        {
            var uploads = Path.Combine(env.ContentRootPath, "uploads");
            // Linux: any path gives the disk it is mounted on (Docker volume). Windows only knows drive letters.
            _drive = new DriveInfo(OperatingSystem.IsWindows() ? Path.GetPathRoot(Path.GetFullPath(uploads))! : uploads);
            // Empty (Docker variable left out) = the default.
            var reserveMb = int.TryParse(configuration["Storage:ReserveMb"], out var mb) && mb >= 0 ? mb : DefaultReserveMb;
            ReserveBytes = reserveMb * StorageSize.Mb;
        }

        public long FreeBytes => _drive.AvailableFreeSpace;
        public long ReserveBytes { get; }
        public long RoomBytes => Math.Max(0, FreeBytes - ReserveBytes);

        public void EnsureRoom(long bytes)
        {
            if (bytes > RoomBytes)
                throw new AppException("Le serveur n'a presque plus d'espace disque : les envois sont arrêtés. Prévenez l'administrateur de l'instance.", 507);
        }
    }
}
