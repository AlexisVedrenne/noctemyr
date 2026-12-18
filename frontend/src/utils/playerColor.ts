import type { CampaignPlayerDto } from 'src/interfaces/api/world/campaignPlayerDto';

const FALLBACK_COLORS = ['#f59e0b', '#10b981', '#60a5fa', '#f472b6', '#a78bfa', '#fb923c'];

/**
 * Colour of a member on the map (ping, live cursor): the colour chosen in the campaign,
 * otherwise a stable one derived from their id, so every screen shows the same colour.
 */
export function playerColor(players: readonly CampaignPlayerDto[], userId: string | null | undefined): string {
  const chosen = userId ? players.find((p) => p.id === userId)?.color : null;
  if (chosen) return chosen;
  const key = userId ?? '';
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) & 0xffff;
  return FALLBACK_COLORS[h % FALLBACK_COLORS.length] ?? FALLBACK_COLORS[0]!;
}

/** Text colour readable on a member's colour (dark ink on light colours, white on dark ones). */
export function inkOn(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return '#0a0c14';
  const n = parseInt(m[1]!, 16);
  const lin = (c: number) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  const lum = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return lum > 0.22 ? '#0a0c14' : '#ffffff';
}

/** Name of a member on the map: their pseudo, otherwise their first name. */
export function playerName(players: readonly CampaignPlayerDto[], userId: string | null | undefined): string {
  const p = userId ? players.find((pl) => pl.id === userId) : undefined;
  return p?.pseudo || p?.firstName || '?';
}
