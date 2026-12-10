/**
 * Musical moods of the ambiances (documents/design/direction-le-seuil.md § 5.2).
 * One mode per ambiance, one shared opening motif (the Noctaris identity).
 * Scene sounds stay sparse: never a continuous noise bed.
 */

export type SpotSound = 'embers' | 'waves' | 'chimes' | 'birds' | 'drips' | 'creak' | 'bells';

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
  // ré phrygien dominant : sombre
  cendres:    { root: 146.83, scale: [0, 1, 4, 5, 7, 8, 10], chords: [[0, 4, 7], [1, 5, 8]], step: 0.62, spots: ['embers'] },
  // la dorien : mélancolique
  marees:     { root: 220.0, scale: [0, 2, 3, 5, 7, 9, 10], chords: [[0, 3, 7], [-2, 2, 5]], step: 0.7, spots: ['waves', 'chimes'] },
  // gamme par tons : étrange
  neant:      { root: 261.63, scale: [0, 2, 4, 6, 8, 10], chords: [[0, 4, 8], [2, 6, 10]], step: 0.95, spots: ['chimes'] },
  // sol pentatonique majeur : lumineux
  sanctuaire: { root: 196.0, scale: [0, 2, 4, 7, 9], chords: [[0, 4, 7], [-3, 0, 4]], step: 0.5, spots: ['birds'] },
  // mi locrien : désolé, accords diminués
  ruines:     { root: 164.81, scale: [0, 1, 3, 5, 6, 8, 10], chords: [[0, 3, 6], [-2, 1, 5]], step: 0.85, spots: ['creak'] },
  // ré majeur : chaleureux, plus vif
  taverne:    { root: 146.83, scale: [0, 2, 4, 5, 7, 9, 11], chords: [[0, 4, 7], [5, 9, 12]], step: 0.45, spots: ['embers'] },
  // do phrygien, lent : souterrain
  crypte:     { root: 130.81, scale: [0, 1, 3, 5, 7, 8, 10], chords: [[0, 3, 7], [1, 5, 8]], step: 1.0, spots: ['drips'] },
  // fa lydien : nocturne, suspendu
  cite:       { root: 174.61, scale: [0, 2, 4, 6, 7, 9, 11], chords: [[0, 4, 7], [2, 6, 9]], step: 0.65, spots: ['bells'] },
} satisfies Record<string, Mood>;

export type MoodKey = keyof typeof MOODS;

/** Degrees and lengths (in steps) of the opening motif, the same for every ambiance. */
export const MOTIF: [number, number][] = [[0, 1], [2, 1], [4, 1], [3, 1], [4, 2.5]];
