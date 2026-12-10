/**
 * Musical moods of the ambiances (documents/design/direction-le-seuil.md § 5.2).
 * One mode per ambiance, one shared opening motif (the Noctaris identity).
 * The full ambiance catalogue (scenes, particles, accent) comes with step 3.
 */

export type SpotSound = 'embers' | 'waves' | 'chimes' | 'birds';

export interface Mood {
  /** Root frequency (Hz) of the harp. */
  root: number;
  /** Scale, in semitones from the root. */
  scale: number[];
  /** Pad chords, in semitones from an octave below the root. */
  chords: number[][];
  /** Step of the generative harp, in seconds. */
  step: number;
  /** Sparse scene sounds played over the music. */
  spots: SpotSound[];
}

export const MOODS = {
  cendres:    { root: 146.83, scale: [0, 1, 4, 5, 7, 8, 10], chords: [[0, 4, 7], [1, 5, 8]], step: 0.62, spots: ['embers'] },
  marees:     { root: 220.0, scale: [0, 2, 3, 5, 7, 9, 10], chords: [[0, 3, 7], [-2, 2, 5]], step: 0.7, spots: ['waves', 'chimes'] },
  neant:      { root: 261.63, scale: [0, 2, 4, 6, 8, 10], chords: [[0, 4, 8], [2, 6, 10]], step: 0.95, spots: ['chimes'] },
  sanctuaire: { root: 196.0, scale: [0, 2, 4, 7, 9], chords: [[0, 4, 7], [-3, 0, 4]], step: 0.5, spots: ['birds'] },
} satisfies Record<string, Mood>;

export type MoodKey = keyof typeof MOODS;

/** Degrees and lengths (in steps) of the opening motif, the same for every ambiance. */
export const MOTIF: [number, number][] = [[0, 1], [2, 1], [4, 1], [3, 1], [4, 2.5]];

/**
 * Mood preselected by a game system, until campaigns get their own ambiance (step 3).
 * Les Cendres will get « Ruines » (post-apocalyptic) with the catalogue.
 */
export function moodForGameSystem(gameSystemKey: string | null | undefined): MoodKey {
  switch (gameSystemKey) {
    case 'vestigia': return 'neant';
    case 'les-cendres': return 'cendres';
    default: return 'sanctuaire';
  }
}
