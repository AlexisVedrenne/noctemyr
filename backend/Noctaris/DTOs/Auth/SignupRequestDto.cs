using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Auth
{
    public class SignupRequestDto
    {
        [Required]
        [StringLength(254)]
        [JsonPropertyName("email")]
        public string Email { get; set; } = string.Empty;

        /// <summary>Campaign invitation the visitor came from: put back in the link, so they join it afterwards.</summary>
        [StringLength(200)]
        [JsonPropertyName("campaignToken")]
        public string? CampaignToken { get; set; }
    }
}
