// Draws the images of the sample campaign into docs/demo/images (see README.md).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from './browser.mjs';
import * as layout from './layout.mjs';

const dir = new URL('./images/', import.meta.url);
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
await page.evaluate((l) => Object.assign(window, l), { INN_WALLS: layout.INN_WALLS, CRYPT_WALLS: layout.CRYPT_WALLS, CRYPT_ROOMS: layout.CRYPT_ROOMS });
await page.evaluate(readFileSync(new URL('./art.js', import.meta.url), 'utf8'));
const save = async (name, call) => {
  const url = await page.evaluate(`(${call}).toDataURL('image/webp', 0.86)`);
  const data = Buffer.from(url.split(',')[1], 'base64');
  writeFileSync(new URL(`${name}.webp`, dir), data);
  console.log(name, Math.round(data.length / 1024), 'KB');
};
await save('inn', 'drawInn()');
await save('crypt', 'drawCrypt()');
for (const [name, look] of Object.entries(layout.TOKENS)) await save(name, `drawToken(${JSON.stringify(look)})`);
await browser.close();
