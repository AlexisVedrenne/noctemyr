namespace Noctaris.Services.Storage
{
    public static class StorageSize
    {
        public const long Mb = 1024 * 1024;

        /// <summary>Largest limit that can be typed: 1 TB.</summary>
        public const int MaxLimitMb = 1024 * 1024;

        /// <summary>Proposed when open registration is turned on without a limit: about fifty maps.</summary>
        public const int DefaultLimitMb = 250;

        public static bool IsValidLimit(int mb) => mb is >= 0 and <= MaxLimitMb;
    }
}
