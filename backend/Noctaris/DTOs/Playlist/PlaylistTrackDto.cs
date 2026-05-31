using System.Text.Json.Serialization;

namespace Noctaris.DTOs.Playlist
{
    public class PlaylistTrackDto
    {
        [JsonPropertyName("id")]
        public Guid Id { get; set; }

        [JsonPropertyName("playlistId")]
        public Guid PlaylistId { get; set; }

        [JsonPropertyName("order")]
        public int Order { get; set; }

        [JsonPropertyName("title")]
        public string Title { get; set; } = string.Empty;

        [JsonPropertyName("sourceType")]
        public string SourceType { get; set; } = "file";

        [JsonPropertyName("mediaFileId")]
        public Guid? MediaFileId { get; set; }

        [JsonPropertyName("youtubeUrl")]
        public string? YoutubeUrl { get; set; }
    }
}
