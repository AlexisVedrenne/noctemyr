/**
 * What the home page shows of a campaign ("a table"): role, status, game master,
 * ambiance, players. Built from the campaign list (GET campaign/all).
 */
import type { CampaignDto } from 'src/interfaces/api/world/campaignDto';
import { ambianceOf, type AmbianceKey } from 'src/ambiances/catalog';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';

export type TableStatus = 'active' | 'prep' | 'paused' | 'ended';
export type TableRole = 'gm' | 'player';

export interface TableFace {
  id: string;
  initial: string;
  color: string;
  pseudo: string;
}

export interface HomeTable {
  id: string;
  name: string;
  description: string;
  status: TableStatus;
  role: TableRole;
  /** The user owns the table's world (may delete it). */
  owned: boolean;
  /** Who runs the table (tables one plays at only). */
  gmName: string | null;
  worldId: string | null;
  worldName: string;
  system: string;
  updatedAt: string;
  ambiance: AmbianceKey;
  coverId: string | null;
  /** The players (not the game masters), for the faces and the party. */
  players: TableFace[];
}

/** Player colours when a member has not chosen one. */
const FALLBACK_COLORS = ['#FDC800', '#93C5FD', '#86EFAC', '#FCA5A5', '#C4B5FD', '#FDBA74', '#FDE68A'];

export function colorFor(id: string, color?: string | null): string {
  if (color && /^#[0-9a-f]{6}$/i.test(color)) return color;
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return FALLBACK_COLORS[h % FALLBACK_COLORS.length]!;
}

export function initialOf(name: string | null | undefined): string {
  return (name ?? '?').trim().charAt(0).toUpperCase() || '?';
}

function statusOf(s: string | null | undefined): TableStatus {
  switch (s) {
    case 'Active': return 'active';
    case 'Paused': return 'paused';
    case 'Ended': return 'ended';
    default: return 'prep';
  }
}

/**
 * The user's role at a table: its world's owner runs it; otherwise their member
 * role decides (GameMaster runs it, Player / Observer plays).
 */
function roleOf(c: CampaignDto, owned: boolean, userId: string | null): TableRole {
  if (owned) return 'gm';
  const me = c.players?.find((p) => p.id === userId);
  return me?.campaignRole === 'GameMaster' || me?.campaignRole === 'Owner' ? 'gm' : 'player';
}

function gmNameOf(c: CampaignDto): string | null {
  const gm = c.players?.find((p) => p.campaignRole === 'GameMaster' || p.campaignRole === 'Owner');
  return gm?.pseudo ?? c.world?.owner?.pseudo ?? null;
}

export function toHomeTable(c: CampaignDto, owned: boolean, userId: string | null): HomeTable | null {
  if (!c.id) return null;
  const role = roleOf(c, owned, userId);
  return {
    id: c.id,
    name: c.name ?? '',
    description: (c.description ?? '').trim(),
    status: statusOf(c.status),
    role,
    owned,
    gmName: role === 'player' ? gmNameOf(c) : null,
    worldId: c.world?.id ?? c.worldId ?? null,
    worldName: c.world?.name ?? '',
    system: c.gameSystemKey ? gameSystemRegistry.getLabel(c.gameSystemKey) : '',
    updatedAt: c.updatedAt ?? '',
    ambiance: ambianceOf(c),
    coverId: c.cover?.id ?? null,
    players: (c.players ?? [])
      .filter((p) => p.id && p.campaignRole === 'Player')
      .map((p) => ({ id: p.id!, initial: initialOf(p.pseudo), color: colorFor(p.id!, p.color), pseudo: p.pseudo ?? '' })),
  };
}

/** "il y a 2 jours", "hier"… in the page's language. */
export function relativeTime(iso: string, locale: string): string {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return '';
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const s = Math.round((then - Date.now()) / 1000);
  const abs = Math.abs(s);
  if (abs < 60) return rtf.format(0, 'second');
  if (abs < 3600) return rtf.format(Math.round(s / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(s / 3600), 'hour');
  if (abs < 86400 * 7) return rtf.format(Math.round(s / 86400), 'day');
  if (abs < 86400 * 30) return rtf.format(Math.round(s / (86400 * 7)), 'week');
  if (abs < 86400 * 365) return rtf.format(Math.round(s / (86400 * 30)), 'month');
  return rtf.format(Math.round(s / (86400 * 365)), 'year');
}

/** Normalised for search: lower case, no accents. */
export function fold(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/**
 * The invitation token in a pasted link (…/#/campaign/join/<token>) or the token
 * alone; null when it is neither.
 */
export function inviteToken(input: string): string | null {
  const s = input.trim();
  const m = /campaign\/join\/([A-Za-z0-9_-]+)/.exec(s);
  if (m) return m[1] ?? null;
  return /^[A-Za-z0-9_-]{16,}$/.test(s) ? s : null;
}
