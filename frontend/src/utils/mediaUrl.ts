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

/**
 * Opens a file in a new tab. Not by its address: the service worker of the installed app answers a page of the site
 * with the app itself. The tab opens at once (a later one would be blocked), the file follows.
 */
export async function openMedia(url: string): Promise<void> {
  const tab = window.open('', '_blank');
  try {
    const file = URL.createObjectURL(await fetchMedia(url));
    if (tab) tab.location.href = file;
    setTimeout(() => URL.revokeObjectURL(file), 60_000);
  } catch (e) {
    tab?.close();
    throw e;
  }
}
