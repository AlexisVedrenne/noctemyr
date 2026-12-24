import { api } from 'src/boot/axios';
import session from 'src/plugin/localStorage';

export function mediaUrl(id: string | null | undefined, thumbnail = false): string {
  if (!id) return '';
  const base = api.defaults.baseURL ?? '';
  const token = session.getSession()?.accessToken ?? '';
  const qs = thumbnail ? `?access_token=${token}&thumbnail=true` : `?access_token=${token}`;
  return `${base}/media/file/${id}${qs}`;
}

/**
 * Bytes of a `mediaUrl()`. That URL already holds the API address: without `baseURL: ''`, axios
 * would add it again when it is relative ("/api", as in the Docker images) and get a 404.
 */
export async function fetchMedia(url: string): Promise<Blob> {
  const { data } = await api.get<Blob>(url, { baseURL: '', responseType: 'blob' });
  return data;
}
