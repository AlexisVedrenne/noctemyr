namespace Noctaris.Entities
{
    /// <summary>Settings of the whole instance, changed from the Admin page. A single row (Id = 1).</summary>
    public class InstanceSettings
    {
        public const int SingleId = 1;

        public int Id { get; set; } = SingleId;

        /// <summary>Anyone may ask for an account (link sent to their address). Off by default: invitations only.</summary>
        public bool OpenRegistration { get; set; }

        /// <summary>Storage of each account, in MB (0 = no limit). User.StorageLimitMb overrides it.</summary>
        public int AccountStorageLimitMb { get; set; }

        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
    }
}
