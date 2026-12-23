import { t } from 'src/plugin/i18n';

/** "1.2 MB" (English) or "1,2 Mo" (French). */
export function humanSize(bytes: number | null | undefined): string {
  if (bytes == null) return '';
  const units = ['storage.b', 'storage.kb', 'storage.mb', 'storage.gb'];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  const digits = n < 10 && i > 0 && !Number.isInteger(n) ? 1 : 0;
  return `${n.toFixed(digits).replace('.', t('storage.decimal'))} ${t(units[i]!)}`;
}

/** Audio file (shown with a note icon instead of a thumbnail). */
export function isAudio(f: { mimeType?: string | null | undefined; name?: string | null | undefined }): boolean {
  return (f.mimeType ?? '').startsWith('audio/') || /\.(mp3|ogg|wav|flac|m4a|aac|opus)$/i.test(f.name ?? '');
}
