import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';

/** Sign-up link for an invitation token, on the address this app is served from (hash router). */
export function registerLink(token: string): string {
  return `${window.location.origin}${window.location.pathname}#/register?token=${encodeURIComponent(token)}`;
}

/** Copies to the clipboard and says so; a refusal (permissions, http) only tells how to copy by hand. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    notify.doneNotify(t('admin.invitations.linkCopied'));
    return true;
  } catch {
    notify.warningNotify(t('admin.invitations.copyFailed'));
    return false;
  }
}
