using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Admin
{
    public class InstanceSettingsDto
    {
        [JsonPropertyName("openRegistration")]
        public bool OpenRegistration { get; set; }

        /// <summary>Output only: without a mail server, open registration cannot be turned on.</summary>
        [JsonPropertyName("mailConfigured")]
        public bool MailConfigured { get; set; }

        /// <summary>Space of each account in MB, 0 = no limit.</summary>
        [JsonPropertyName("accountStorageLimitMb")]
        public int AccountStorageLimitMb { get; set; }
    }

    /// <summary>What changes; a field left out keeps its value.</summary>
    public class UpdateInstanceSettingsDto
    {
        [JsonPropertyName("openRegistration")]
        public bool? OpenRegistration { get; set; }

        [JsonPropertyName("accountStorageLimitMb")]
        public int? AccountStorageLimitMb { get; set; }
    }
}
