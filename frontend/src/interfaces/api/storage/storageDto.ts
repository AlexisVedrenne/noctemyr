/** Space taken by the signed-in account. limitBytes null = no limit. */
export interface StorageUsageDto {
  usedBytes: number;
  fileCount: number;
  limitBytes: number | null;
}

export interface StoredFileDto {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  createdAt: string;
}

/** Space of the whole instance (super-admin). Uploads stop when freeBytes goes under reserveBytes. */
export interface InstanceStorageDto {
  usedBytes: number;
  fileCount: number;
  freeBytes: number;
  reserveBytes: number;
}
