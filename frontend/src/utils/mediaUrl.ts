import { api } from 'src/boot/axios';
import session from 'src/plugin/localStorage';

export function mediaUrl(id: string | null | undefined, thumbnail = false): string {
  if (!id) return '';
  const base = api.defaults.baseURL ?? '';
  const token = session.getSession()?.accessToken ?? '';
  const qs = thumbnail ? `?access_token=${token}&thumbnail=true` : `?access_token=${token}`;
  return `${base}/media/file/${id}${qs}`;
}
