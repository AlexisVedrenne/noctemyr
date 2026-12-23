namespace Noctaris.Helpers
{
    /// <summary>Types accepted as media. They are served back as they are: never one that can carry a script (HTML, SVG).</summary>
    public static class MediaTypes
    {
        private static readonly HashSet<string> Allowed = new(StringComparer.OrdinalIgnoreCase)
        {
            "image/jpeg", "image/png", "image/webp", "image/gif",
            "audio/mpeg", "audio/ogg", "audio/wav", "audio/mp4",
            "video/mp4", "video/webm",
            "application/pdf"
        };

        public static bool IsAllowed(string? mimeType) => mimeType != null && Allowed.Contains(mimeType);
    }
}
