// Prepares the images of the sample campaign from the artists' originals: maps cropped and laid on paper, portraits
// framed as round tokens. The originals are downloaded once into .cache/. Authors and licences: CREDITS.md.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { chromium } from './browser.mjs';
import { CELL, MAPS, PAPER, TOKENS } from './layout.mjs';

const DYSON = 'https://dysonlogos.blog/wp-content/uploads';
const WESNOTH = 'https://raw.githubusercontent.com/wesnoth/wesnoth/master/data/core/images/portraits';
const FLARE = 'https://opengameart.org/sites/default/files/flareportraitpack.zip';
const SOURCES = {
  imp: `${DYSON}/2024/01/the-strangled-imp-nogrid.png`, skulls: `${DYSON}/2023/10/index-card-descent-nogrid.png`,
  lyra: [FLARE, 'FlareFemaleHero2.png'], stranger: [FLARE, 'FlareFemaleHero3.png'], brom: [FLARE, 'FlareMaleHero3.png'],
  sorin: `${WESNOTH}/humans/mage.webp`, innkeeper: `${WESNOTH}/humans/mage-silver.webp`, goblin: `${WESNOTH}/goblins/impaler.webp`,
  skeleton: `${WESNOTH}/undead/skeleton.webp`, king: `${WESNOTH}/undead/ancient-lich.webp`,
};
const cache = new URL('./.cache/', import.meta.url), images = new URL('./images/', import.meta.url);
mkdirSync(cache, { recursive: true }); mkdirSync(images, { recursive: true });

async function original(name) {
  const file = new URL(name, cache);
  if (!existsSync(file)) {
    const [url, inside] = [SOURCES[name]].flat();
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!res.ok) throw new Error(`${url} -> ${res.status}`);
    let data = Buffer.from(await res.arrayBuffer());
    if (inside) { const zip = new URL('pack.zip', cache); writeFileSync(zip, data); data = execFileSync('unzip', ['-p', fileURLToPath(zip), `*${inside}`], { maxBuffer: 1e9 }); }
    writeFileSync(file, data);
  }
  return readFileSync(file);
}
for (const name of Object.keys(SOURCES)) await original(name);

const server = createServer((req, res) => { res.setHeader('Access-Control-Allow-Origin', '*'); res.end(readFileSync(new URL(`.${req.url}`, cache))); }).listen(0);
const base = `http://localhost:${server.address().port}`;
const browser = await chromium.launch();
const page = await browser.newPage();
const save = (name, url) => { const data = Buffer.from(url.split(',')[1], 'base64'); writeFileSync(new URL(`${name}.webp`, images), data); console.log(name, Math.round(data.length / 1024), 'KB'); };

for (const [name, map] of Object.entries(MAPS)) save(name, await page.evaluate(async ({ map, CELL, PAPER, src }) => {
  const img = new Image(); img.crossOrigin = ''; img.src = src; await img.decode();
  const c = document.createElement('canvas'); c.width = map.width * CELL; c.height = map.height * CELL;
  const g = c.getContext('2d'); g.fillStyle = PAPER; g.fillRect(0, 0, c.width, c.height);
  const shade = g.createRadialGradient(c.width / 2, c.height / 2, c.height * 0.4, c.width / 2, c.height / 2, c.width * 0.65);
  shade.addColorStop(0, 'rgba(90,50,10,0)'); shade.addColorStop(1, 'rgba(90,50,10,0.38)'); g.fillStyle = shade; g.fillRect(0, 0, c.width, c.height);
  // Ink on paper: the white of the scan disappears.
  g.globalCompositeOperation = 'multiply'; g.imageSmoothingQuality = 'high';
  const [x, y, w, h] = map.take, k = CELL / 300; g.drawImage(img, x, y, w, h, map.put[0] * CELL, map.put[1] * CELL, w * k, h * k);
  return c.toDataURL('image/webp', 0.86);
}, { map, CELL, PAPER, src: `${base}/${map.source}` }));

for (const [name, look] of Object.entries(TOKENS)) save(name, await page.evaluate(async ({ look, src }) => {
  const img = new Image(); img.crossOrigin = ''; img.src = src; await img.decode();
  const S = 400, m = S / 2, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  g.save(); g.beginPath(); g.arc(m, m, m - 6, 0, 7); g.clip();
  const bg = g.createRadialGradient(m, m * 0.7, 20, m, m, m * 1.1); bg.addColorStop(0, look.bg[0]); bg.addColorStop(1, look.bg[1]); g.fillStyle = bg; g.fillRect(0, 0, S, S);
  g.imageSmoothingQuality = 'high'; const [x, y, s] = look.box.map((v) => v * img.width); g.drawImage(img, x, y, s, s, 0, 0, S, S); g.restore();
  g.lineWidth = 16; g.strokeStyle = look.ring; g.beginPath(); g.arc(m, m, m - 12, 0, 7); g.stroke();
  g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.55)'; g.beginPath(); g.arc(m, m, m - 21, 0, 7); g.stroke();
  return c.toDataURL('image/webp', 0.88);
}, { look, src: `${base}/${look.source}` }));
await browser.close(); server.close();
