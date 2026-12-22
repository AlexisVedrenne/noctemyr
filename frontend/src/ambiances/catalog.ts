/**
 * Catalogue of the campaign ambiances (documents/feature-le-seuil.md § 3).
 * An ambiance = an animated scene (scenes.ts) + a musical mood (moods.ts).
 * The server keeps the same list of keys (AmbianceCatalog) and refuses others.
 */
import type { MoodKey } from './moods';

export const AMBIANCE_KEYS = ['cendres', 'marees', 'neant', 'sanctuaire', 'ruines', 'taverne', 'crypte', 'cite'] as const satisfies readonly MoodKey[];

export type AmbianceKey = (typeof AMBIANCE_KEYS)[number];

export function isAmbianceKey(key: string | null | undefined): key is AmbianceKey {
  return !!key && (AMBIANCE_KEYS as readonly string[]).includes(key);
}

/** Ambiance preselected by a game system (a campaign without its own keeps this one). */
export function defaultAmbianceFor(gameSystemKey: string | null | undefined): AmbianceKey {
  switch (gameSystemKey) {
    case 'vestigia': return 'neant';
    case 'les-cendres': return 'ruines';
    case 'srd5e': return 'taverne';
    default: return 'sanctuaire';
  }
}

/** The ambiance a campaign shows: its own, otherwise its game system's. */
export function ambianceOf(campaign: { ambianceKey?: string | null | undefined; gameSystemKey?: string | null | undefined } | null | undefined): AmbianceKey {
  if (isAmbianceKey(campaign?.ambianceKey)) return campaign.ambianceKey;
  return defaultAmbianceFor(campaign?.gameSystemKey);
}
