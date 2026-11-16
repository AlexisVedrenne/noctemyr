import { marked } from 'marked';
import DOMPurify from 'dompurify';

/**
 * Markdown or TipTap HTML to safe HTML (the result goes to v-html, so it is always sanitized).
 */
export function markdownToHtml(content: string | null | undefined): string {
  if (!content) return '';
  // Vrai HTML TipTap : contient des balises structurantes (h1-h6, ul, ol, blockquote, hr, strong, em...)
  if (/<(h[1-6]|ul|ol|blockquote|hr|strong|em|li)\b/i.test(content)) return sanitize(content);
  // Markdown brut ou markdown wrappé par TipTap en <p> simples — on strip et on convertit
  const plain = content.replace(/<\/?(p|br)\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').trim();
  return sanitize(marked.parse(plain) as string);
}

function sanitize(html: string): string {
  return DOMPurify.sanitize(html, { USE_PROFILES: { html: true } });
}
