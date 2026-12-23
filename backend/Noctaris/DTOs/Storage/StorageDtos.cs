namespace Noctaris.DTOs.Storage
{
    /// <summary>Space taken by one account.</summary>
    public class StorageUsageDto
    {
        public long UsedBytes { get; set; }
        public int FileCount { get; set; }
        /// <summary>Null = no limit.</summary>
        public long? LimitBytes { get; set; }
    }

    /// <summary>A file of the account, in the list that helps to make room.</summary>
    public class StoredFileDto
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string MimeType { get; set; } = string.Empty;
        public long Size { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    /// <summary>Space of the whole instance (super admin).</summary>
    public class InstanceStorageDto
    {
        public long UsedBytes { get; set; }
        public int FileCount { get; set; }
        public long FreeBytes { get; set; }
        /// <summary>Uploads stop when the free space goes under it.</summary>
        public long ReserveBytes { get; set; }
    }

    public class AccountStorageLimitDto
    {
        /// <summary>MB; 0 = no limit, null = the instance's limit.</summary>
        public int? LimitMb { get; set; }
    }
}
