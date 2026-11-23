import axios from 'axios';
import { api } from 'src/boot/axios';
import { apiErrorMessage } from 'src/plugin/apiError';

/** The export asks for a file (blob): a refusal's JSON message is inside that blob. */
export async function mapExportErrorMessage(error: unknown): Promise<string> {
  if (axios.isAxiosError(error) && error.response?.data instanceof Blob) {
    try {
      const body = JSON.parse(await error.response.data.text()) as { message?: unknown };
      if (typeof body.message === 'string' && body.message) return body.message;
    } catch { /* not JSON: generic message below */ }
  }
  return apiErrorMessage(error);
}
import type { MapImportResultDto } from 'src/interfaces/api/map/mapImportResultDto';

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
