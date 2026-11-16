using Noctaris.Exceptions;
using SkiaSharp;

namespace Noctaris.Helpers
{
    /// <summary>
    /// Upload re-encoding and thumbnails, with SkiaSharp (MIT).
    /// Re-encoding drops metadata (EXIF, GPS position of photos) and anything hidden after the image data.
    /// </summary>
    public static class ImageProcessing
    {
        public const int ThumbnailWidth = 400;
        private const int LossyQuality = 80;

        /// <summary>
        /// Saves an uploaded image to <paramref name="destPath"/>, re-encoded in its own format
        /// (JPEG / WebP quality 80, PNG lossless). GIFs are copied as is to keep their animation.
        /// </summary>
        public static async Task SaveUploadAsync(Stream input, string contentType, string destPath)
        {
            if (contentType.Equals("image/gif", StringComparison.OrdinalIgnoreCase))
            {
                await using var raw = File.Create(destPath);
                await input.CopyToAsync(raw);
                return;
            }

            using var buffer = new MemoryStream();
            await input.CopyToAsync(buffer);
            buffer.Position = 0;
            using var bitmap = SKBitmap.Decode(buffer)
                ?? throw new AppException("Image illisible ou corrompue.", 400);

            var format = contentType.ToLowerInvariant() switch
            {
                "image/jpeg" => SKEncodedImageFormat.Jpeg,
                "image/webp" => SKEncodedImageFormat.Webp,
                _ => SKEncodedImageFormat.Png,
            };
            await WriteAsync(bitmap, format, destPath);
        }

        /// <summary>
        /// Writes a thumbnail at most <paramref name="maxWidth"/> px wide (height keeps the ratio,
        /// small images are not enlarged). Encoded from the thumbnail's extension; a GIF source gives
        /// a PNG of its first frame (browsers sniff the content, the .gif name is kept for the URLs).
        /// </summary>
        public static async Task CreateThumbnailAsync(string sourcePath, string thumbPath, int maxWidth = ThumbnailWidth)
        {
            using var source = SKBitmap.Decode(sourcePath)
                ?? throw new AppException("Image illisible ou corrompue.", 400);

            if (source.Width <= maxWidth)
            {
                await WriteAsync(source, FormatForPath(thumbPath), thumbPath);
                return;
            }

            var height = Math.Max(1, (int)Math.Round(source.Height * (double)maxWidth / source.Width));
            using var resized = source.Resize(new SKImageInfo(maxWidth, height), new SKSamplingOptions(SKCubicResampler.Mitchell))
                ?? throw new InvalidOperationException("Redimensionnement de l'image impossible.");
            await WriteAsync(resized, FormatForPath(thumbPath), thumbPath);
        }

        private static SKEncodedImageFormat FormatForPath(string path) => Path.GetExtension(path).ToLowerInvariant() switch
        {
            ".jpg" or ".jpeg" => SKEncodedImageFormat.Jpeg,
            ".webp" => SKEncodedImageFormat.Webp,
            _ => SKEncodedImageFormat.Png,
        };

        private static async Task WriteAsync(SKBitmap bitmap, SKEncodedImageFormat format, string path)
        {
            using var image = SKImage.FromBitmap(bitmap);
            using var data = image.Encode(format, format == SKEncodedImageFormat.Png ? 100 : LossyQuality)
                ?? throw new InvalidOperationException($"Encodage {format} impossible.");
            await using var file = File.Create(path);
            data.SaveTo(file);
        }
    }
}
