namespace Noctaris.Services.Storage
{
    /// <summary>An uploaded file as it lies on the disk: the file itself and, for an image, its thumbnail.</summary>
    public static class StoredFile
    {
        public static string ThumbnailPath(string path) => Path.Combine(
            Path.GetDirectoryName(path)!,
            $"{Path.GetFileNameWithoutExtension(path)}_thumbnail{Path.GetExtension(path)}");

        /// <summary>Bytes taken on the disk, thumbnail included (0 when the file is gone).</summary>
        public static long SizeOnDisk(string path) => Length(path) + Length(ThumbnailPath(path));

        /// <summary>Deletes the file and its thumbnail; one that is already gone is not an error.</summary>
        public static void Delete(string path)
        {
            File.Delete(path);
            File.Delete(ThumbnailPath(path));
        }

        /// <summary>After the rows are gone: a file still open elsewhere must not fail the whole request.</summary>
        public static void DeleteAll(IEnumerable<string> paths, ILogger logger)
        {
            foreach (var path in paths)
            {
                try { Delete(path); }
                catch (DirectoryNotFoundException) { /* already gone */ }
                catch (Exception e) when (e is IOException or UnauthorizedAccessException)
                {
                    logger.LogWarning(e, "Uploaded file not deleted: {Path}", path);
                }
            }
        }

        private static long Length(string path)
        {
            var info = new FileInfo(path);
            return info.Exists ? info.Length : 0;
        }
    }
}
