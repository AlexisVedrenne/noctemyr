using System.Text.Json.Serialization;

namespace Noctaris.DTOs.QuickAction
{
    /// <summary>A shortcut, read and written. Its place in the list is its order; the id is given by the server.</summary>
    public class QuickActionDto
    {
        [JsonPropertyName("id")] public Guid Id { get; set; }
        [JsonPropertyName("actionKey")] public string? ActionKey { get; set; }
        [JsonPropertyName("formula")] public string? Formula { get; set; }
        [JsonPropertyName("label")] public string Label { get; set; } = string.Empty;
    }
}
