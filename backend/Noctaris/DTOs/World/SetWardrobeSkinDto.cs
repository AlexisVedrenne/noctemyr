using System.Text.Json.Serialization;

namespace Noctaris.DTOs.World
{
    public class SetWardrobeSkinDto
    {
        [JsonPropertyName("mediaFileId")]
        public Guid MediaFileId { get; set; }
    }
}
