// Draws every app icon from the moon emblem (components/seuil/SeuilMark.vue): node scripts/make-icons.mjs
// Uses the browser of tests/e2e (npm ci there first).
import { createRequire } from 'node:module';
import { readdirSync, writeFileSync } from 'node:fs';

const { chromium } = createRequire(new URL('../tests/e2e/package.json', import.meta.url))('@playwright/test');
const PUBLIC = new URL('../frontend/public/', import.meta.url);
const ICONS = new URL('icons/', PUBLIC);

const GOLD = '#FDC800';
const NIGHT = '#04080F';
const MOON = 'M78 28a38 38 0 1 0 24 66A31 31 0 0 1 78 28z';
const STAR = 'M42 42l2.5 5.5 6 .8-4.4 4.1 1.1 6-5.2-3-5.2 3 1.1-6-4.4-4.1 6-.8z';
const SKY = `<defs><radialGradient id="s" cx="50%" cy="42%" r="75%"><stop offset="0" stop-color="#14264F"/><stop offset="1" stop-color="${NIGHT}"/></radialGradient></defs>`;
const emblem = `<circle cx="66" cy="66" r="60" fill="none" stroke="${GOLD}" stroke-width="2.5"/>
  <circle cx="66" cy="66" r="52" fill="none" stroke="${GOLD}" stroke-width="1.5" opacity=".5"/>
  <path fill="${GOLD}" d="${MOON}"/><path fill="#FFF" d="${STAR}"/>`;
const svg = (viewBox, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${SKY}${body}</svg>`;

/** Installed app: full square (phones cut the corners themselves), the emblem inside the safe area. */
const app = svg('-24 -24 180 180', `<rect x="-24" y="-24" width="180" height="180" fill="url(#s)"/>${emblem}`);
/** Browser tab: a disc; the smallest sizes keep only the moon. */
const tab = svg('0 0 132 132', `<circle cx="66" cy="66" r="66" fill="url(#s)"/>${emblem}`);
const tabSmall = svg('0 0 132 132', `<circle cx="66" cy="66" r="66" fill="#0A1630"/><path fill="${GOLD}" transform="translate(66 66) scale(1.22) translate(-69 -66)" d="${MOON}"/>`);

const browser = await chromium.launch();
const page = await browser.newPage();
async function png(drawing, width, height = width) {
  await page.setViewportSize({ width, height });
  const side = width === height ? width : Math.round(Math.min(width, height) * 0.4);
  const background = width === height ? 'transparent' : NIGHT;
  await page.setContent(`<style>*{margin:0}body{width:${width}px;height:${height}px;display:grid;place-items:center;background:${background}}svg{display:block;width:${side}px;height:${side}px}</style>${drawing}`);
  return page.screenshot({ omitBackground: true });
}

for (const name of readdirSync(ICONS).filter((f) => f.endsWith('.png'))) {
  const [, w, h] = /(\d+)x(\d+)\.png$/.exec(name).map(Number);
  const drawing = name.startsWith('favicon') ? (w <= 32 ? tabSmall : tab) : w === h ? app : svg('0 0 132 132', emblem);
  writeFileSync(new URL(name, ICONS), await png(drawing, w, h));
}

// favicon.ico: PNG images behind the ICO directory.
const sizes = [16, 32, 48];
const images = [];
for (const s of sizes) images.push(await png(s <= 32 ? tabSmall : tab, s));
await browser.close();
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(sizes.length, 4);
let offset = head.length;
sizes.forEach((s, i) => {
  const at = 6 + 16 * i;
  head.writeUInt8(s, at);
  head.writeUInt8(s, at + 1);
  head.writeUInt16LE(1, at + 4);
  head.writeUInt16LE(32, at + 6);
  head.writeUInt32LE(images[i].length, at + 8);
  head.writeUInt32LE(offset, at + 12);
  offset += images[i].length;
});
writeFileSync(new URL('favicon.ico', PUBLIC), Buffer.concat([head, ...images]));

// Safari pinned tab: one colour, chosen by the browser.
writeFileSync(new URL('safari-pinned-tab.svg', ICONS), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="20 20 90 90"><path d="${MOON}"/></svg>\n`);
console.log('icons done');
