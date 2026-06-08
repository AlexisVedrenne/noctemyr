import { api } from 'src/boot/axios';

export interface MapImportResultDto {
  mapsImported: number;
  stagesImported: number;
  wallsImported: number;
  lightsImported: number;
  mediaFilesImported: number;
  warnings: string[];
}

export async function exportMaps(campaignId: string, mapIds?: string[]): Promise<void> {
  const params = mapIds && mapIds.length > 0 ? `?mapIds=${mapIds.join(',')}` : '';
  const response = await api.get<Blob>(
    `/campaign/${campaignId}/maps/export${params}`,
    { responseType: 'blob', timeout: 120_000 },
  );
  const blob = new Blob([response.data], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `maps-export-${new Date().toISOString().slice(0, 10)}.zip`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function importMaps(
  campaignId: string,
  file: File,
): Promise<MapImportResultDto> {
  const form = new FormData();
  form.append('file', file);
  const response = await api.post<MapImportResultDto>(
    `/campaign/${campaignId}/maps/import`,
    form,
    { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120_000 },
  );
  return response.data;
}
