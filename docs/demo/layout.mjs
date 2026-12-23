// The sample maps: where the walls, lights and tokens go, in cells. Drawings by Dyson Logos (CREDITS.md).
// Each wall was placed by reading the drawing: `inn`, `up` and `crypt` turn a point of a preview into cells.
const w = (at) => (x1, y1, x2, y2, type = 'solid', extra = {}) => { const [a, b, c, d] = [...at(x1, y1), ...at(x2, y2)]; return { x1: a, y1: b, x2: c, y2: d, type, ...extra }; };
const inn = (x, y) => [x / 102.1 + 2, y / 102.1 + 2];
const up = (x, y) => [x / 102.1 + 2, y / 102.1 + 1.667];
const crypt = (x, y) => [x / 60 - 14, y / 60 + 1];
const outline = (at, points) => points.map(([x, y]) => at(x, y));

export const CELL = 100;
export const PAPER = '#b8976a';

/** What make-art.mjs takes from each drawing: 300 px of the original = one cell. */
export const MAPS = {
  inn: { width: 18, height: 14, source: 'imp', take: [0, 3200, 5000, 4000], put: [1, 0.667] },
  upstairs: { width: 18, height: 14, source: 'imp', take: [0, 0, 5000, 3180], put: [1, 1] },
  crypt: { width: 16, height: 9, source: 'skulls', take: [4600, 0, 4400, 2400], put: [1.333, 1] },
};

const g = w(inn);
export const INN_WALLS = [
  g(102, 204, 718, 204), g(718, 204, 1033, 204), g(1033, 204, 1112, 204, 'door', { soundPreset: 'wood' }), g(1112, 204, 1330, 204),
  g(102, 204, 102, 422), g(102, 422, 102, 498, 'window'), g(102, 498, 102, 625), g(102, 625, 102, 706, 'window'), g(102, 706, 102, 916),
  g(102, 916, 213, 916), g(213, 916, 295, 916, 'door', { soundPreset: 'wood' }), g(295, 916, 420, 916), g(420, 916, 497, 916, 'window'), g(497, 916, 612, 916),
  g(612, 916, 612, 718), g(612, 718, 680, 718), g(680, 718, 752, 718, 'window'), g(752, 718, 817, 718), g(817, 718, 817, 815),
  g(817, 815, 920, 918, 'window'), g(920, 918, 1030, 918), g(1030, 918, 1112, 918, 'window'), g(1112, 918, 1225, 918), g(1225, 918, 1330, 815, 'window'),
  g(1330, 815, 1330, 604), g(1330, 604, 1330, 530, 'door', { soundPreset: 'wood' }), g(1330, 530, 1330, 204),
  // Kitchen and storeroom: its door is the locked one of the story.
  g(817, 204, 817, 318), g(817, 318, 817, 386, 'door', { soundPreset: 'metal', isDoorLocked: true }), g(817, 386, 817, 505), g(817, 505, 1330, 505),
  // Stairwell
  g(718, 204, 718, 95), g(718, 95, 1225, 95), g(1225, 95, 1225, 122), g(1225, 122, 1225, 172, 'door', { soundPreset: 'wood' }), g(1225, 172, 1225, 204),
];
export const INN_ROOF = outline(inn, [[80, 185], [700, 185], [700, 75], [1247, 75], [1247, 185], [1352, 185], [1352, 825], [1235, 940], [915, 940], [838, 862], [838, 700], [592, 700], [592, 936], [80, 936]]);

const u = w(up);
export const UPSTAIRS_WALLS = [
  u(102, 240, 510, 240), u(510, 240, 623, 240), u(623, 240, 705, 240, 'door', { soundPreset: 'wood' }), u(705, 240, 1330, 240),
  u(510, 240, 510, 125), u(510, 125, 860, 125),
  u(102, 240, 102, 452), u(102, 452, 102, 528, 'window'), u(102, 528, 102, 662), u(102, 662, 102, 738, 'window'), u(102, 738, 102, 955),
  u(102, 955, 212, 955), u(212, 955, 295, 955, 'window'), u(295, 955, 418, 955), u(418, 955, 497, 955, 'window'), u(497, 955, 612, 955),
  u(612, 955, 612, 445), u(612, 445, 735, 445), u(612, 750, 680, 750), u(680, 750, 755, 750, 'window'), u(755, 750, 925, 750), u(925, 750, 1018, 750, 'window'), u(1018, 750, 1135, 750), u(1135, 750, 1215, 750, 'window'), u(1215, 750, 1330, 750),
  u(1118, 240, 1118, 350), u(1118, 350, 1118, 432, 'door', { soundPreset: 'wood' }), u(1118, 432, 1118, 750), u(1015, 445, 1118, 445),
  u(1330, 240, 1330, 352), u(1330, 352, 1330, 430, 'window'), u(1330, 430, 1330, 562), u(1330, 562, 1330, 645, 'window'), u(1330, 645, 1330, 750),
];
export const UPSTAIRS_ROOF = outline(up, [[80, 220], [490, 220], [490, 108], [1000, 108], [1000, 220], [1352, 220], [1352, 770], [635, 770], [635, 975], [80, 975]]);

const c = w(crypt);
export const CRYPT_WALLS = [
  c(1018, 70, 1560, 70), c(1560, 70, 1560, 125), c(1560, 125, 1560, 180, 'door', { soundPreset: 'stone', isDoorLocked: true }), c(1560, 180, 1560, 232), c(1018, 70, 1018, 362),
  c(1080, 232, 1255, 232), c(1318, 232, 1560, 232), c(1080, 232, 1080, 298), c(1080, 298, 1255, 298), c(1255, 232, 1255, 298), c(1318, 232, 1318, 298), c(1318, 298, 1500, 298),
  c(1255, 262, 1318, 262, 'door', { soundPreset: 'stone' }), c(1018, 362, 1500, 362),
  c(1500, 240, 1500, 310), c(1500, 310, 1500, 350, 'door', { soundPreset: 'cell' }), c(1500, 350, 1500, 415), c(1500, 240, 1680, 240), c(1740, 240, 1745, 240), c(1745, 240, 1745, 415), c(1500, 415, 1745, 415),
  c(1560, 120, 1740, 120), c(1740, 120, 1740, 240), c(1585, 180, 1680, 180), c(1680, 180, 1680, 240), c(1680, 215, 1740, 215, 'door', { soundPreset: 'stone', isDoorLocked: true }),
];

/** Points of interest, in cells. */
export const AT = {
  hearth: inn(302, 262), oven: inn(1268, 400), tables: [inn(460, 510), inn(668, 510), inn(970, 765), inn(1195, 708)], porch: inn(500, 985), backDoor: inn(1390, 575),
  innStairs: inn(880, 150), trapdoor: inn(1080, 350), innLanding: inn(1075, 150), frontDoor: inn(254, 1060),
  upHearth: up(302, 285), upStairs: up(785, 182), upLanding: up(662, 185), upLamp: up(870, 600), upRoom: up(1230, 480),
  cryptStairs: crypt(1052, 330), cryptLanding: crypt(1175, 330), circle: crypt(1500, 122), pool: crypt(1620, 330), sconce: crypt(1045, 150), farSconce: crypt(1350, 148),
};

/** Cells of the tokens. */
export const TOKENS_AT = {
  inn: { lyra: [9, 5], brom: [9, 7], sorin: [7, 4], innkeeper: [11, 7], stranger: [14, 8], goblin: [[1, 6], [5, 12], [16, 10]] },
  crypt: { king: [9, 2], skeleton: [[8, 2], [8, 4]], heroes: { Lyra: [5, 3], Brom: [6, 2], Sorin: [4, 4] } },
};

/** Portraits: file of the artist, square taken from it (fractions of its width), colours of the ring and the background. */
export const TOKENS = {
  lyra: { source: 'lyra', box: [0.1, 0.1, 0.78], bg: ['#6f8f6a', '#17241a'], ring: '#d9b14a' },
  brom: { source: 'brom', box: [0.1, 0.12, 0.8], bg: ['#8a96a6', '#1c222c'], ring: '#d9b14a' },
  sorin: { source: 'sorin', box: [0.22, 0.02, 0.5], bg: ['#8f7ab5', '#22183a'], ring: '#d9b14a' },
  innkeeper: { source: 'innkeeper', box: [0.18, 0.12, 0.42], bg: ['#a08a5a', '#33290f'], ring: '#93b8f5' },
  stranger: { source: 'stranger', box: [0.14, 0.1, 0.78], bg: ['#6a7f8c', '#141c22'], ring: '#93b8f5' },
  goblin: { source: 'goblin', box: [0.2, 0.31, 0.5], bg: ['#a5644a', '#2b110a'], ring: '#c0392b' },
  skeleton: { source: 'skeleton', box: [0.2, 0.08, 0.5], bg: ['#66708a', '#12151f'], ring: '#c0392b' },
  king: { source: 'king', box: [0.14, 0, 0.56], bg: ['#3f8a7c', '#071c1c'], ring: '#c0392b' },
};
