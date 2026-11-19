import DOMPurify from 'dompurify';
import type { JournalEntryDto } from 'src/interfaces/api/world/journalEntryDto';

export interface JournalGroup {
  key: string;
  label: string;
  entries: JournalEntryDto[];
}

/** Session date (or creation date) as a local date: "2026-11-16" must not shift to the 15th. */
function entryDate(raw: string): Date {
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  return day ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])) : new Date(raw);
}

/** Entries grouped by month of their session date (creation date when missing), newest first. */
export function groupByMonth(entries: JournalEntryDto[], locale: string): JournalGroup[] {
  const map = new Map<string, JournalGroup>();
  for (const entry of entries) {
    const d = entryDate((entry.sessionDate ?? entry.createdAt).substring(0, 10));
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (!map.has(key)) {
      map.set(key, { key, label: d.toLocaleDateString(locale, { month: 'long', year: 'numeric' }), entries: [] });
    }
    map.get(key)!.entries.push(entry);
  }
  return [...map.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([, v]) => v);
}

export function formatSessionDate(dateStr: string, locale: string): string {
  return entryDate(dateStr.substring(0, 10)).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Safe HTML of an entry: TipTap HTML, or legacy plain-text markdown converted. */
export function renderJournalContent(content: string): string {
  if (!content) return '';
  let html: string;
  if (content.trimStart().startsWith('<')) {
    html = content;
  } else {
    html = content
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/^#{3} (.+)$/gm, '<h3>$1</h3>')
      .replace(/^#{2} (.+)$/gm, '<h2>$1</h2>')
      .replace(/^# (.+)$/gm, '<h1>$1</h1>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/`(.+?)`/g, '<code>$1</code>')
      .replace(/^---$/gm, '<hr/>')
      .replace(/^- (.+)$/gm, '<li>$1</li>')
      .replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>')
      .replace(/\n/g, '<br/>');
  }
  return DOMPurify.sanitize(html, { USE_PROFILES: { html: true } });
}
