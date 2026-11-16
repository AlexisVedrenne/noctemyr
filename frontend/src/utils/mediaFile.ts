/** "1.2 MB" style size for a file card. */
export function humanSize(bytes: number | null | undefined): string {
  if (bytes == null) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n.toFixed(n < 10 && i > 0 ? 1 : 0)} ${units[i]}`;
}

/** Audio file (shown with a note icon instead of a thumbnail). */
export function isAudio(f: { mimeType?: string | null | undefined; name?: string | null | undefined }): boolean {
  return (f.mimeType ?? '').startsWith('audio/') || /\.(mp3|ogg|wav|flac|m4a|aac|opus)$/i.test(f.name ?? '');
}
