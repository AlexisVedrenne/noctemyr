// Maps and tokens of the sample campaign, drawn by code: no image to license, same result at each run.
// Runs inside a browser page (see make-art.mjs). 1 cell = 70 px.
const C = 70;

function rng(seed) {
  let a = seed;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function canvas(w, h) {
  const el = document.createElement('canvas'); el.width = w; el.height = h;
  return [el, el.getContext('2d')];
}
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/** Ground: a base colour with soft patches, then thousands of small strokes. */
function ground(g, r, x, y, w, h, base, dark, light, strokes) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = rgb(base); g.fillRect(x, y, w, h);
  for (let i = 0; i < (w * h) / 26000; i++) {
    const px = x + r() * w, py = y + r() * h, s = 60 + r() * 190;
    const grad = g.createRadialGradient(px, py, 0, px, py, s);
    const c = r() < 0.5 ? dark : light;
    grad.addColorStop(0, rgb(c, 0.28)); grad.addColorStop(1, rgb(c, 0));
    g.fillStyle = grad; g.fillRect(px - s, py - s, s * 2, s * 2);
  }
  for (let i = 0; i < ((w * h) / 1000) * strokes; i++) {
    const px = x + r() * w, py = y + r() * h, l = 2 + r() * 7;
    g.strokeStyle = rgb(r() < 0.5 ? dark : light, 0.25 + r() * 0.3); g.lineWidth = 1 + r();
    g.beginPath(); g.moveTo(px, py); g.lineTo(px + (r() - 0.5) * 4, py - l); g.stroke();
  }
  g.restore();
}
/** Wavy band (road, stream). */
function band(g, pts, width, color, edge) {
  const path = () => {
    g.beginPath(); g.moveTo(...pts[0]);
    for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(...pts[i], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    g.lineTo(...pts.at(-1));
  };
  g.lineCap = 'round'; g.lineJoin = 'round';
  path(); g.strokeStyle = edge; g.lineWidth = width + 22; g.stroke();
  path(); g.strokeStyle = color; g.lineWidth = width; g.stroke();
}
function shadow(g, blur, dx, dy, a = 0.55) { g.shadowColor = `rgba(0,0,0,${a})`; g.shadowBlur = blur; g.shadowOffsetX = dx; g.shadowOffsetY = dy; }
function noShadow(g) { g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetX = 0; g.shadowOffsetY = 0; }

function tree(g, r, x, y, size) {
  g.save(); shadow(g, 26, 12, 16, 0.6);
  const tone = r();
  const base = mix([32, 66, 40], [54, 84, 38], tone);
  g.fillStyle = rgb(mix(base, [0, 0, 0], 0.35));
  blob(g, r, x, y, size, 11); g.fill(); noShadow(g);
  for (let k = 0; k < 26; k++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * size * 0.8;
    const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d, s = size * (0.16 + r() * 0.2);
    g.fillStyle = rgb(mix(base, r() < 0.55 ? [126, 158, 74] : [12, 34, 24], 0.12 + r() * 0.3), 0.75);
    blob(g, r, px, py, s, 7); g.fill();
  }
  g.restore();
}
function blob(g, r, x, y, size, n) {
  const pts = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; const d = size * (0.82 + r() * 0.3); return [x + Math.cos(a) * d, y + Math.sin(a) * d]; });
  g.beginPath();
  for (let i = 0; i <= n; i++) {
    const p = pts[i % n], q = pts[(i + 1) % n]; const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    if (i === 0) g.moveTo(...m); else g.quadraticCurveTo(...p, ...m);
  }
  g.closePath();
}
function rock(g, r, x, y, s) {
  g.save(); shadow(g, 10, 4, 6); g.fillStyle = rgb(mix([92, 96, 100], [64, 68, 74], r())); blob(g, r, x, y, s, 7); g.fill(); noShadow(g);
  g.fillStyle = 'rgba(255,255,255,0.1)'; blob(g, r, x - s * 0.2, y - s * 0.25, s * 0.5, 6); g.fill(); g.restore();
}

function planks(g, r, x, y, w, h, base) {
  const ph = 23;
  for (let py = y, row = 0; py < y + h; py += ph, row++) {
    let px = x - r() * 160;
    while (px < x + w) {
      const l = 150 + r() * 170, c = mix(base, r() < 0.5 ? [40, 24, 14] : [168, 118, 72], r() * 0.22);
      const x0 = Math.max(px, x), x1 = Math.min(px + l, x + w), hh = Math.min(ph, y + h - py);
      g.fillStyle = rgb(c); g.fillRect(x0, py, x1 - x0, hh);
      g.strokeStyle = 'rgba(20,10,4,0.55)'; g.lineWidth = 1.5; g.strokeRect(x0, py, x1 - x0, hh);
      g.strokeStyle = 'rgba(30,14,6,0.18)'; g.lineWidth = 1;
      for (let k = 0; k < 3; k++) { const ly = py + 4 + r() * (ph - 8); g.beginPath(); g.moveTo(x0 + 4, ly); g.bezierCurveTo(x0 + l * 0.3, ly + 3, x0 + l * 0.6, ly - 3, x1 - 4, ly); g.stroke(); }
      px += l;
    }
  }
}
function flagstones(g, r, x, y, w, h, base, size = C) {
  for (let py = y; py < y + h; py += size) for (let px = x; px < x + w; px += size) {
    const split = r() < 0.35;
    const cells = split ? [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]] : [[0, 0, 1, 1]];
    for (const [cx, cy, cw, ch] of cells) {
      g.fillStyle = rgb(mix(base, r() < 0.5 ? [14, 16, 22] : [150, 154, 164], r() * 0.2));
      g.beginPath(); g.roundRect(px + cx * size + 2, py + cy * size + 2, cw * size - 4, ch * size - 4, 6); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.05)'; g.lineWidth = 2; g.stroke();
      if (r() < 0.25) { g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1.5; g.beginPath(); const sx = px + r() * size, sy = py + r() * size; g.moveTo(sx, sy); g.lineTo(sx + (r() - 0.5) * 50, sy + (r() - 0.5) * 50); g.stroke(); }
    }
  }
}
/** Thick wall along a segment, in cells. */
function wall(g, r, x1, y1, x2, y2, t = 20, base = [88, 84, 84]) {
  const horizontal = y1 === y2;
  const x = Math.min(x1, x2) * C - t / 2, y = Math.min(y1, y2) * C - t / 2;
  const w = Math.abs(x2 - x1) * C + t, h = Math.abs(y2 - y1) * C + t;
  g.save(); shadow(g, 16, 5, 7, 0.65); g.fillStyle = rgb(mix(base, [0, 0, 0], 0.45)); g.fillRect(x, y, w, h); noShadow(g);
  for (let d = 0; d < (horizontal ? w : h); d += 32) {
    const s = Math.min(29, (horizontal ? w : h) - d); g.fillStyle = rgb(mix(base, r() < 0.5 ? [40, 40, 46] : [170, 164, 156], r() * 0.35));
    g.beginPath(); if (horizontal) g.roundRect(x + d + 1.5, y + 2, s, h - 4, 4); else g.roundRect(x + 2, y + d + 1.5, w - 4, s, 4); g.fill();
  }
  g.restore();
}
function table(g, r, cx, cy, rad, seats) {
  g.save();
  for (let i = 0; i < seats; i++) { const a = (i / seats) * Math.PI * 2 + 0.4; shadow(g, 7, 3, 4); g.fillStyle = '#4a2f1b'; g.beginPath(); g.arc(cx + Math.cos(a) * (rad + 17), cy + Math.sin(a) * (rad + 17), 12, 0, 7); g.fill(); }
  shadow(g, 14, 5, 7); const grad = g.createRadialGradient(cx - 10, cy - 10, 4, cx, cy, rad); grad.addColorStop(0, '#9a6a3d'); grad.addColorStop(1, '#6b4425');
  g.fillStyle = grad; g.beginPath(); g.arc(cx, cy, rad, 0, 7); g.fill(); noShadow(g); g.strokeStyle = '#3a2211'; g.lineWidth = 3; g.stroke();
  for (let i = 0; i < 3; i++) { const a = r() * 7, d = r() * rad * 0.55; g.fillStyle = i ? '#c9a24a' : '#e9dfc8'; g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 5 + r() * 4, 0, 7); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 1; g.stroke(); }
  g.restore();
}
function box(g, x, y, w, h, fill, edge = '#2b1a0e', rad = 5) { g.save(); shadow(g, 12, 4, 6); g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, rad); g.fill(); noShadow(g); g.strokeStyle = edge; g.lineWidth = 3; g.stroke(); g.restore(); }
function crate(g, x, y, s) { box(g, x, y, s, s, '#7a5230'); g.strokeStyle = 'rgba(40,22,10,0.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 4, y + 4); g.lineTo(x + s - 4, y + s - 4); g.moveTo(x + s - 4, y + 4); g.lineTo(x + 4, y + s - 4); g.stroke(); }
function barrel(g, x, y, s) { g.save(); shadow(g, 10, 4, 5); g.fillStyle = '#6e4826'; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); noShadow(g); g.strokeStyle = '#2f2a28'; g.lineWidth = 4; g.stroke(); g.strokeStyle = 'rgba(30,14,6,0.6)'; g.lineWidth = 2; for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(x + k * s * 0.35, y - s * 0.8); g.lineTo(x + k * s * 0.35, y + s * 0.8); g.stroke(); } g.restore(); }
function fire(g, x, y, s) { const gr = g.createRadialGradient(x, y, 2, x, y, s); gr.addColorStop(0, '#fff2b0'); gr.addColorStop(0.35, '#ffb23e'); gr.addColorStop(0.7, '#d9501b'); gr.addColorStop(1, 'rgba(80,20,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); }
function rug(g, x, y, w, h, a, b) { g.save(); shadow(g, 6, 2, 3, 0.4); g.fillStyle = a; g.fillRect(x, y, w, h); noShadow(g); g.strokeStyle = b; g.lineWidth = 6; g.strokeRect(x + 12, y + 12, w - 24, h - 24); g.lineWidth = 2; g.strokeRect(x + 24, y + 24, w - 48, h - 48); g.fillStyle = b; for (let i = 0; i < 5; i++) { const px = x + w * (0.18 + i * 0.16); g.beginPath(); g.moveTo(px, y + h / 2 - 13); g.lineTo(px + 11, y + h / 2); g.lineTo(px, y + h / 2 + 13); g.lineTo(px - 11, y + h / 2); g.fill(); } g.restore(); }
function vignette(g, w, h, a = 0.45) { const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.max(w, h) * 0.65); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${a})`); g.fillStyle = v; g.fillRect(0, 0, w, h); }

/** The inn by the road, 36 × 24 cells. */
window.drawInn = () => {
  const W = 36 * C, H = 24 * C, r = rng(41); const [el, g] = canvas(W, H);
  ground(g, r, 0, 0, W, H, [66, 84, 48], [34, 52, 32], [112, 124, 66], 26);
  band(g, [[29 * C, -80], [30.5 * C, 5 * C], [28 * C, 10 * C], [30 * C, 16 * C], [29 * C, 21 * C], [30 * C, H + 80]], 150, 'rgb(38,78,96)', 'rgb(78,76,54)');
  g.save(); g.globalAlpha = 0.35; for (let i = 0; i < 130; i++) { const y = r() * H, x = 29.2 * C + Math.sin(y / 330) * 45 + (r() - 0.5) * 110; g.strokeStyle = '#a9d4de'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 6, y + 14, x, y + 28); g.stroke(); } g.restore();
  band(g, [[-80, 20.4 * C], [6 * C, 19.6 * C], [13 * C, 20.4 * C], [22 * C, 19.4 * C], [29 * C, 19.8 * C], [W + 80, 18.4 * C]], 170, 'rgb(128,104,72)', 'rgb(88,80,50)');
  band(g, [[10.5 * C, 19.4 * C], [10.5 * C, 18 * C], [10.5 * C, 16.4 * C]], 96, 'rgb(128,104,72)', 'rgba(88,80,50,0.5)');
  for (let i = 0; i < 1500; i++) { const x = r() * W, y = 19.9 * C + (r() - 0.5) * 165; g.fillStyle = r() < 0.5 ? 'rgba(70,54,34,0.35)' : 'rgba(190,166,122,0.3)'; g.beginPath(); g.arc(x, y, 1 + r() * 3.5, 0, 7); g.fill(); }
  g.save(); g.translate(29.3 * C, 19.7 * C); g.rotate(-0.04); shadow(g, 18, 6, 10); g.fillStyle = '#5a3b20'; g.fillRect(-135, -100, 270, 200); noShadow(g); for (let k = 0; k < 11; k++) { g.fillStyle = rgb(mix([122, 84, 48], [84, 54, 30], r())); g.fillRect(-133 + k * 24.5, -98, 22, 196); } g.fillStyle = '#3d2714'; g.fillRect(-140, -106, 280, 12); g.fillRect(-140, 94, 280, 12); g.restore();
  // The building
  const hall = [150, 104, 64].map((v) => v - 20);
  g.save(); shadow(g, 60, 14, 22, 0.8); g.fillStyle = '#000'; g.fillRect(6 * C, 5 * C, 16 * C, 11 * C); g.restore();
  planks(g, r, 6 * C, 5 * C, 10 * C, 11 * C, hall);
  flagstones(g, r, 16 * C, 5 * C, 6 * C, 5 * C, [104, 100, 98], C / 2);
  planks(g, r, 16 * C, 10 * C, 6 * C, 6 * C, [98, 70, 48]);
  rug(g, 8.4 * C, 11.6 * C, 4.2 * C, 2.2 * C, '#6d1f24', '#d5a94a');
  box(g, 12.6 * C, 5.9 * C, 2.6 * C, 0.8 * C, '#7d5230'); box(g, 12.6 * C, 5.9 * C, 0.7 * C, 3 * C, '#7d5230');
  for (let k = 0; k < 4; k++) barrel(g, (13.9 + k * 0.55) * C, 5.45 * C, 15);
  table(g, r, 8.3 * C, 8.6 * C, 46, 5); table(g, r, 11.1 * C, 9.7 * C, 40, 4); table(g, r, 14.1 * C, 11.4 * C, 44, 5); table(g, r, 14 * C, 14.4 * C, 40, 4); table(g, r, 7.6 * C, 14.7 * C, 40, 4);
  box(g, 8.2 * C, 5.15 * C, 2.6 * C, 0.75 * C, '#4d4a4a', '#1c1a1a'); fire(g, 9.5 * C, 5.55 * C, 34);
  box(g, 16.4 * C, 5.3 * C, 2.4 * C, 0.9 * C, '#54504e', '#1c1a1a'); fire(g, 17.2 * C, 5.75 * C, 26);
  box(g, 18 * C, 7.3 * C, 2.2 * C, 1 * C, '#8d6239'); for (let k = 0; k < 6; k++) { g.fillStyle = ['#b8402f', '#d9b45a', '#6f8f3e'][k % 3]; g.beginPath(); g.arc((18.3 + k * 0.32) * C, (7.6 + (k % 2) * 0.35) * C, 9, 0, 7); g.fill(); }
  crate(g, 20.6 * C, 5.4 * C, 54); crate(g, 20.8 * C, 6.4 * C, 48);
  crate(g, 20.5 * C, 10.5 * C, 62); crate(g, 19.5 * C, 10.5 * C, 56); crate(g, 20.6 * C, 11.6 * C, 52); barrel(g, 17 * C, 15.2 * C, 25); barrel(g, 17.8 * C, 15.3 * C, 22); barrel(g, 16.9 * C, 14.4 * C, 22);
  // Stairs down to the crypt
  g.fillStyle = '#0b0a0c'; g.fillRect(19.4 * C, 13.4 * C, 2 * C, 2 * C); for (let k = 0; k < 6; k++) { g.fillStyle = `rgba(150,142,132,${0.95 - k * 0.15})`; g.fillRect(19.4 * C, (13.4 + k * 0.33) * C, 2 * C, 0.27 * C); } g.strokeStyle = '#2a2624'; g.lineWidth = 6; g.strokeRect(19.4 * C, 13.4 * C, 2 * C, 2 * C);
  for (const w of window.INN_WALLS.filter((w) => w.type === 'solid')) wall(g, r, w.x1, w.y1, w.x2, w.y2);
  // Outside
  g.save(); shadow(g, 12, 5, 7); g.fillStyle = '#77757a'; g.beginPath(); g.arc(24.7 * C, 13 * C, 48, 0, 7); g.fill(); noShadow(g); g.fillStyle = '#132a35'; g.beginPath(); g.arc(24.7 * C, 13 * C, 31, 0, 7); g.fill(); g.strokeStyle = '#4b4a4e'; g.lineWidth = 3; for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; g.beginPath(); g.moveTo(24.7 * C + Math.cos(a) * 31, 13 * C + Math.sin(a) * 31); g.lineTo(24.7 * C + Math.cos(a) * 48, 13 * C + Math.sin(a) * 48); g.stroke(); } g.restore();
  crate(g, 23 * C, 15.4 * C, 52); crate(g, 23.9 * C, 15.6 * C, 44); barrel(g, 5.2 * C, 15.3 * C, 24); barrel(g, 4.6 * C, 14.8 * C, 20);
  for (let i = 0; i < 26; i++) rock(g, r, (25.6 + r() * 8) * C, r() * H, 7 + r() * 15);
  const spots = [[1.5, 1.6], [4, 1.1], [7.5, 1.8], [11, 1.1], [14.6, 1.9], [18.4, 1.2], [22, 1.9], [25, 1.2], [1.1, 4.6], [3.4, 6.2], [1.4, 8.4], [2.9, 11], [1, 13.4], [2.6, 16.2], [24.9, 5], [25.6, 8.2], [33, 1.5], [35, 4.2], [32.8, 6.6], [34.8, 9.4], [33, 12.3], [35.2, 14.8], [33.2, 23], [35.4, 22.2], [1.6, 23.2], [5, 23.4], [9, 22.9], [13.6, 23.5], [17.8, 23], [22, 23.4], [25.8, 23]];
  for (const [x, y] of spots) tree(g, r, (x + (r() - 0.5) * 0.5) * C, (y + (r() - 0.5) * 0.4) * C, 74 + r() * 46);
  vignette(g, W, H); return el;
};

/** The crypt under the inn, 28 × 20 cells. */
window.drawCrypt = () => {
  const W = 28 * C, H = 20 * C, r = rng(97); const [el, g] = canvas(W, H);
  ground(g, r, 0, 0, W, H, [24, 23, 28], [10, 10, 14], [48, 46, 54], 12);
  for (const [x, y, w, h] of window.CRYPT_ROOMS) { g.save(); shadow(g, 50, 0, 0, 0.9); g.fillStyle = '#0a0a0d'; g.fillRect(x * C, y * C, w * C, h * C); g.restore(); flagstones(g, r, x * C, y * C, w * C, h * C, [74, 76, 88]); }
  for (let i = 0; i < 60; i++) { const [x, y, w, h] = window.CRYPT_ROOMS[Math.floor(r() * window.CRYPT_ROOMS.length)]; g.fillStyle = `rgba(66,96,60,${0.08 + r() * 0.16})`; blob(g, r, (x + r() * w) * C, (y + r() * h) * C, 16 + r() * 40, 8); g.fill(); }
  // Stairs up
  for (let k = 0; k < 6; k++) { g.fillStyle = `rgba(170,164,156,${0.3 + k * 0.12})`; g.fillRect(2.5 * C, (2.4 + k * 0.33) * C, 2 * C, 0.27 * C); }
  // Tombs
  for (const [x, y] of [[9.5, 2.6], [12.5, 2.6], [15.5, 2.6], [9.5, 5.6], [12.5, 5.6], [15.5, 5.6]]) { box(g, x * C, y * C, 1 * C, 1.9 * C, '#8a8a94', '#33333b', 6); box(g, (x + 0.12) * C, (y + 0.12) * C, 0.76 * C, 1.66 * C, '#9d9da8', '#5b5b66', 5); g.fillStyle = '#6a6a76'; g.fillRect((x + 0.45) * C, (y + 0.4) * C, 7, 62); g.fillRect((x + 0.27) * C, (y + 0.65) * C, 32, 7); }
  // Great hall: ritual circle and altar
  const cx = 19 * C, cy = 14 * C; g.save(); g.strokeStyle = 'rgba(120,220,200,0.75)'; g.shadowColor = '#4fe0c0'; g.shadowBlur = 24; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, 165, 0, 7); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, 138, 0, 7); g.stroke(); g.beginPath(); for (let k = 0; k <= 7; k++) { const a = (k * 3 / 7) * 6.283 - 1.57; const p = [cx + Math.cos(a) * 138, cy + Math.sin(a) * 138]; if (k) g.lineTo(...p); else g.moveTo(...p); } g.stroke(); g.restore();
  box(g, 23.6 * C, 13.1 * C, 1.2 * C, 1.9 * C, '#5d5560', '#26222b'); fire(g, 24.2 * C, 13.5 * C, 13); fire(g, 24.2 * C, 14.6 * C, 13);
  for (const [x, y] of [[15.2, 11.2], [15.2, 16.8], [22.8, 11.2], [22.8, 16.8]]) { g.save(); shadow(g, 20, 6, 9, 0.8); g.fillStyle = '#6c6c78'; g.beginPath(); g.arc(x * C, y * C, 34, 0, 7); g.fill(); noShadow(g); g.fillStyle = '#8c8c99'; g.beginPath(); g.arc(x * C - 4, y * C - 5, 24, 0, 7); g.fill(); g.restore(); }
  // Side room
  crate(g, 2.4 * C, 15.8 * C, 56); crate(g, 3.3 * C, 16 * C, 48); barrel(g, 2.8 * C, 12 * C, 24); for (let i = 0; i < 26; i++) { g.fillStyle = r() < 0.5 ? '#d8d2be' : '#b9b19a'; g.save(); g.translate((3 + r() * 5.4) * C, (11.4 + r() * 5) * C); g.rotate(r() * 6); g.beginPath(); g.roundRect(-10, -2.5, 20, 5, 2.5); g.fill(); g.restore(); }
  for (let i = 0; i < 40; i++) { const [x, y, w, h] = window.CRYPT_ROOMS[Math.floor(r() * window.CRYPT_ROOMS.length)]; rock(g, r, (x + 0.2 + r() * (w - 0.4)) * C, (y + 0.2 + r() * (h - 0.4)) * C, 3 + r() * 8); }
  for (const w of window.CRYPT_WALLS.filter((w) => w.type === 'solid')) wall(g, r, w.x1, w.y1, w.x2, w.y2, 24, [70, 70, 80]);
  vignette(g, W, H, 0.55); return el;
};

/** Token: a bust on a coloured background, in a ring. */
window.drawToken = (o) => {
  const S = 400, [el, g] = canvas(S, S), m = S / 2, r = rng(o.seed ?? 5);
  g.beginPath(); g.arc(m, m, m - 6, 0, 7); g.save(); g.clip();
  const bg = g.createRadialGradient(m, m * 0.7, 20, m, m, m * 1.1); bg.addColorStop(0, o.bg[0]); bg.addColorStop(1, o.bg[1]); g.fillStyle = bg; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.05})`; blob(g, r, r() * S, r() * S, 20 + r() * 50, 7); g.fill(); }
  shadow(g, 30, 0, 8, 0.6);
  g.fillStyle = o.cloth; g.beginPath(); g.moveTo(30, S); g.bezierCurveTo(50, 290, 130, 268, m, 268); g.bezierCurveTo(270, 268, 350, 290, 370, S); g.fill(); // shoulders
  if (o.hood) { g.fillStyle = o.hood; g.beginPath(); g.moveTo(m, 52); g.bezierCurveTo(330, 80, 312, 250, 300, 300); g.lineTo(100, 300); g.bezierCurveTo(88, 250, 70, 80, m, 52); g.fill(); }
  if (o.hair && !o.hood) { g.fillStyle = o.hair; g.beginPath(); g.ellipse(m, 172, 92, o.long ? 122 : 100, 0, 0, 7); g.fill(); if (o.long) { g.beginPath(); g.roundRect(108, 160, 184, 160, 60); g.fill(); } }
  if (o.ears) { g.fillStyle = o.skin; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(m + s * 62, 170); g.lineTo(m + s * o.ears, 128); g.lineTo(m + s * 58, 218); g.fill(); } }
  if (o.horns) { g.strokeStyle = '#d8ccb0'; g.lineWidth = 20; g.lineCap = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(m + s * 50, 116); g.quadraticCurveTo(m + s * 122, 106, m + s * 112, 40); g.stroke(); } }
  g.fillStyle = o.skin; g.beginPath(); g.moveTo(m - 68, 160); g.bezierCurveTo(m - 74, 92, m + 74, 92, m + 68, 160); g.bezierCurveTo(m + 66, 230, m + 28, 266, m, 268); g.bezierCurveTo(m - 28, 266, m - 66, 230, m - 68, 160); g.fill(); noShadow(g);
  const side = g.createLinearGradient(m - 70, 0, m + 70, 0); side.addColorStop(0, 'rgba(0,0,0,0)'); side.addColorStop(0.55, 'rgba(0,0,0,0)'); side.addColorStop(1, 'rgba(0,0,0,0.42)'); g.fillStyle = side; g.fill();
  if (o.hood) { const sh = g.createLinearGradient(0, 95, 0, 190); sh.addColorStop(0, 'rgba(0,0,0,0.85)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sh; g.fill(); }
  if (o.hair && !o.hood) { g.fillStyle = o.hair; g.beginPath(); g.moveTo(m - 74, 158); g.bezierCurveTo(m - 60, 72, m + 60, 72, m + 74, 158); g.bezierCurveTo(m + 40, 112, m - 10, 122, m - 74, 158); g.fill(); }
  if (o.beard) { g.fillStyle = o.beard; g.beginPath(); g.moveTo(m - 66, 188); g.bezierCurveTo(m - 40, 208, m + 40, 208, m + 66, 188); g.bezierCurveTo(m + 62, 270, m + 26, 324, m, 328); g.bezierCurveTo(m - 26, 324, m - 62, 270, m - 66, 188); g.fill(); }
  for (const s of [-1, 1]) { if (o.skull) { g.fillStyle = '#0c0a10'; g.beginPath(); g.ellipse(m + s * 28, 176, 19, 23, 0, 0, 7); g.fill(); } g.save(); if (o.glow) { g.shadowColor = o.eyes; g.shadowBlur = 22; } g.fillStyle = o.eyes; g.beginPath(); g.ellipse(m + s * 28, 176, o.skull ? 6 : 9, o.skull ? 6 : 6, 0, 0, 7); g.fill(); g.restore(); if (!o.skull) { g.strokeStyle = o.beard ?? o.hair ?? 'rgba(0,0,0,0.6)'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(m + s * 14, 158); g.lineTo(m + s * 42, 152); g.stroke(); } }
  if (o.skull) { g.fillStyle = '#0c0a10'; g.beginPath(); g.moveTo(m, 200); g.lineTo(m - 9, 219); g.lineTo(m + 9, 219); g.fill(); g.strokeStyle = '#0c0a10'; g.lineWidth = 3; for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(m + k * 9, 234); g.lineTo(m + k * 9, 252); g.stroke(); } } else { g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 4; g.beginPath(); g.moveTo(m, 182); g.lineTo(m - 7, 210); g.lineTo(m + 5, 212); g.stroke(); if (!o.beard) { g.beginPath(); g.moveTo(m - 20, 236); g.quadraticCurveTo(m, o.fangs ? 248 : 242, m + 20, 236); g.stroke(); } }
  if (o.fangs) { g.fillStyle = '#eee4c8'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(m + s * 18, 240); g.lineTo(m + s * 12, 222); g.lineTo(m + s * 8, 240); g.fill(); } }
  if (o.crown) { g.fillStyle = '#d9b14a'; g.strokeStyle = '#6d5116'; g.lineWidth = 4; g.beginPath(); g.moveTo(m - 74, 128); g.lineTo(m - 82, 62); g.lineTo(m - 38, 96); g.lineTo(m, 46); g.lineTo(m + 38, 96); g.lineTo(m + 82, 62); g.lineTo(m + 74, 128); g.closePath(); g.fill(); g.stroke(); }
  g.restore(); g.lineWidth = 16; g.strokeStyle = o.ring; g.beginPath(); g.arc(m, m, m - 12, 0, 7); g.stroke(); g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.55)'; g.beginPath(); g.arc(m, m, m - 21, 0, 7); g.stroke();
  return el;
};
