// Walls, doors and rooms of the sample maps, in cells: read by the drawing (art.js) and by the seed (seed.mjs).
const w = (x1, y1, x2, y2, type = 'solid', extra = {}) => ({ x1, y1, x2, y2, type, ...extra });

export const CELL = 70;

export const INN = { width: 36, height: 24 };
export const INN_WALLS = [
  w(6, 5, 12, 5), w(12, 5, 13.5, 5, 'window'), w(13.5, 5, 22, 5),
  w(6, 5, 6, 8), w(6, 8, 6, 9.5, 'window'), w(6, 9.5, 6, 12), w(6, 12, 6, 13.5, 'window'), w(6, 13.5, 6, 16),
  w(6, 16, 10, 16), w(10, 16, 11, 16, 'door', { soundPreset: 'wood' }), w(11, 16, 22, 16),
  w(22, 5, 22, 7), w(22, 7, 22, 8.5, 'window'), w(22, 8.5, 22, 16),
  w(16, 5, 16, 7), w(16, 7, 16, 8, 'door', { soundPreset: 'wood' }), w(16, 8, 16, 12), w(16, 12, 16, 13, 'door', { soundPreset: 'metal', isDoorLocked: true }), w(16, 13, 16, 16),
  w(16, 10, 22, 10),
];
export const INN_ROOF = [[5.8, 4.8], [22.2, 4.8], [22.2, 16.2], [5.8, 16.2]];

export const CRYPT = { width: 28, height: 20 };
export const CRYPT_ROOMS = [[2, 2, 5, 5], [7, 4, 2, 1], [9, 2, 9, 6], [13, 8, 1, 2], [14, 10, 11, 8], [2, 11, 7, 6], [9, 13, 5, 1]];
export const CRYPT_WALLS = [
  w(2, 2, 7, 2), w(2, 2, 2, 7), w(2, 7, 7, 7), w(7, 2, 7, 4), w(7, 5, 7, 7),
  w(7, 4, 9, 4), w(7, 5, 9, 5), w(9, 4, 9, 5, 'door', { soundPreset: 'stone' }),
  w(9, 2, 18, 2), w(9, 2, 9, 4), w(9, 5, 9, 8), w(18, 2, 18, 8), w(9, 8, 13, 8), w(14, 8, 18, 8),
  w(13, 8, 13, 10), w(14, 8, 14, 10),
  w(13, 10, 14, 10, 'door', { soundPreset: 'cell' }), w(14, 10, 25, 10), w(25, 10, 25, 18), w(14, 18, 25, 18), w(14, 10, 14, 13), w(14, 14, 14, 18),
  w(9, 13, 14, 13), w(9, 14, 14, 14), w(9, 13, 9, 14, 'door', { soundPreset: 'wood' }),
  w(2, 11, 9, 11), w(2, 11, 2, 17), w(2, 17, 9, 17), w(9, 11, 9, 13), w(9, 14, 9, 17),
];

/** Looks of the tokens (drawToken in art.js). */
export const TOKENS = {
  lyra: { seed: 1, bg: ['#5f86b8', '#16294a'], cloth: '#27496d', skin: '#e7b996', hair: '#7a2f1d', long: true, eyes: '#234', ears: 104, ring: '#d9b14a' },
  brom: { seed: 2, bg: ['#b8824a', '#3c2110'], cloth: '#6b6f78', skin: '#d79c78', hair: '#54341e', beard: '#6b4326', eyes: '#1d2a22', ring: '#d9b14a' },
  sorin: { seed: 3, bg: ['#7a5fae', '#1f1438'], cloth: '#3b2a63', hood: '#4a3480', skin: '#c99574', eyes: '#d8f0ff', glow: true, ring: '#d9b14a' },
  innkeeper: { seed: 4, bg: ['#9a8a55', '#33290f'], cloth: '#7b3b2a', skin: '#e2b08e', hair: '#8d8d8d', beard: '#a5a29a', eyes: '#2a2a2a', ring: '#93b8f5' },
  stranger: { seed: 5, bg: ['#4c5a52', '#101714'], cloth: '#20302a', hood: '#2a3f36', skin: '#a9876c', eyes: '#9fe0a8', ring: '#93b8f5' },
  goblin: { seed: 6, bg: ['#8c4a34', '#2b110a'], cloth: '#5a3a22', skin: '#7f9a4a', eyes: '#ffd84a', ears: 134, fangs: true, ring: '#c0392b' },
  skeleton: { seed: 7, bg: ['#566074', '#12151f'], cloth: '#3a3d49', skin: '#d9d3bf', skull: true, eyes: '#6ff0d0', glow: true, ring: '#c0392b' },
  king: { seed: 8, bg: ['#2f7a6c', '#071c1c'], cloth: '#2a2038', skin: '#e2dcc6', skull: true, crown: true, eyes: '#4fffd8', glow: true, ring: '#c0392b' },
};
