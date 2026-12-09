/**
 * Chat text to HTML: **bold** and *italic*, nothing else. The text is escaped first, so the only
 * tags in the result are the <strong> / <em> added here (safe for v-html). Shared by the chat and
 * its toasts so a message looks the same in both.
 */
export function renderChatMarkdown(text: string): string {
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  return escaped
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');
}
