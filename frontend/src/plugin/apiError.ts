import axios from 'axios';
import { t } from 'src/plugin/i18n';

/**
 * Message to show for a failed API call: the server's own message, its validation errors
 * (ASP.NET `errors`), or a plain explanation of the status (rate limit, offline...).
 */
export function apiErrorMessage(error: unknown): string {
  if (!axios.isAxiosError(error)) return t('errors.unknown');
  const status = error.response?.status;
  if (!status) return t('errors.network');
  if (status === 429) return t('errors.tooManyRequests');
  const data = error.response?.data as { message?: unknown; errors?: Record<string, unknown> } | undefined;
  if (typeof data?.message === 'string' && data.message) return data.message;
  if (data?.errors && typeof data.errors === 'object') {
    const messages = Object.values(data.errors).flat().filter((m): m is string => typeof m === 'string');
    if (messages.length) return [...new Set(messages)].join(' ');
  }
  return t('errors.http', { status });
}
