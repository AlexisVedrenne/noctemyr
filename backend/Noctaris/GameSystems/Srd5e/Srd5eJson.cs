using System.Text.Json;
using System.Text.Json.Nodes;

namespace Noctaris.GameSystems
{
    /// <summary>Reading values of a stored sheet: a wrong type or a missing key gives null.</summary>
    internal static class Srd5eJson
    {
        public static JsonObject Parse(string? json)
        {
            JsonObject sheet;
            try { sheet = string.IsNullOrWhiteSpace(json) ? new JsonObject() : JsonNode.Parse(json) as JsonObject ?? new JsonObject(); }
            catch (JsonException) { sheet = new JsonObject(); }
            return sheet;
        }

        public static string? Known(string? key, IEnumerable<string> known) => key != null && known.Contains(key) ? key : null;

        public static string? Str(JsonNode? n) => n is JsonValue v && v.TryGetValue<string>(out var s) ? s : null;

        public static string? Text(JsonNode? n, int max) => Str(n) is string s ? (s.Length > max ? s[..max] : s) : null;

        public static int? Int(JsonNode? n)
        {
            if (n is not JsonValue v) return null;
            if (v.TryGetValue<int>(out var i)) return i;
            if (v.TryGetValue<double>(out var d) && double.IsFinite(d)) return (int)Math.Round(d);
            return null;
        }
    }
}
