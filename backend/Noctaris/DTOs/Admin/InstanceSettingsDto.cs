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
    }
}
