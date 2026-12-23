import { api } from 'src/boot/axios';
import type { StorageUsageDto, StoredFileDto } from 'src/interfaces/api/storage/storageDto';

/** Space of the signed-in account. All throw on failure: the caller shows the message. */
export async function fetchStorageUsage(): Promise<StorageUsageDto> {
  return (await api.get<StorageUsageDto>('storage')).data;
}

/** The largest files first. */
export async function fetchLargestFiles(): Promise<StoredFileDto[]> {
  return (await api.get<StoredFileDto[]>('storage/files')).data;
}

export async function deleteStoredFile(id: string): Promise<void> {
  await api.delete(`media/file/${id}`);
}

/** An archive also holds its descriptions (same margin as the server). */
const ARCHIVE_MARGIN = 10 * 1024 * 1024;

/**
 * Does the archive have a chance to fit? Asked before sending it: a refusal in the middle of a long upload
 * would only show as a lost connection.
 */
export async function archiveFits(file: File): Promise<boolean> {
  const { usedBytes, limitBytes } = await fetchStorageUsage();
  return limitBytes === null || file.size - ARCHIVE_MARGIN <= limitBytes - usedBytes;
}
