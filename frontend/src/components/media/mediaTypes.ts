// Shapes of the folder tree returned by GET /media/folder/{entityType}/{entityId}.

export interface MediaFile {
  id: string;
  name: string;
  path: string;
  mimeType: string;
  size: number;
  isActive: boolean;
  isResource: boolean;
  createdAt: string;
}

export interface MediaFolder {
  id: string;
  name: string;
  subFolders?: MediaFolder[];
  files?: MediaFile[];
}

/** Entity the explorer's folders belong to (e.g. a Map or a Character). */
export interface CreatingFolder {
  entityId: string;
  entityType: string;
  name: string | null;
  parentId: string | null;
}
