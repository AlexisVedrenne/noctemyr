// Screenshots of the documentation, taken on the sample campaign (see README.md).
//   node docs/demo/shots.mjs fr            every screenshot in French
//   node docs/demo/shots.mjs en 'combat|sky'   only those whose name matches
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from './browser.mjs';
import { CELL } from './layout.mjs';
import { accounts, seed } from './seed.mjs';
import { TEXTS } from './texts.mjs';

const lang = process.argv[2] === 'en' ? 'en' : 'fr';
const only = process.argv[3] ?? '';
const API = process.env.DEMO_API ?? 'http://localhost:5099/api';
const FRONT = process.env.DEMO_FRONT ?? 'http://localhost:9100';
const locale = lang === 'en' ? 'en-US' : 'fr-FR';
const out = new URL(`../public/shots/${lang}/`, import.meta.url);
mkdirSync(out, { recursive: true });

// Texts of the app itself, so that a renamed button fails here in one place only.
const file = (name) => import(new URL(`../../frontend/src/i18n/${lang}/${name}.ts`, import.meta.url).href);
const names = { ui: 'game/interface', tokens: 'game/tokens', account: 'account', campaignUi: 'campaign', settings: 'campaignSettings', character: 'character', home: 'home', admin: 'admin', notes: 'game/notes' };
const texts = Object.fromEntries(await Promise.all(Object.entries(names).map(async ([key, name]) => [key, await file(name)])));

const users = await accounts(API, locale, 'Demo-Password-123!');
const T = TEXTS[lang];
const list = await users.gm.get('/campaign/all');
const found = (Array.isArray(list) ? list : list.campaigns ?? []).find((x) => x.name === T.campaign[0]);
const demo = found ? null : await seed(users, lang);
const campaign = found?.id ?? demo.campaign;
const maps = await users.gm.get(`/map/${campaign}/all`);
const stageOf = (name) => maps.find((m) => m.name === name).stages[0];
const inn = maps.find((m) => m.name === T.maps.inn).stages.find((x) => x.level === 0), crypt = stageOf(T.maps.crypt);
const worldId = demo?.world ?? found.worldId ?? found.world?.id;

const browser = await chromium.launch();
const pages = {};
async function open(user, viewport = { width: 1600, height: 900 }, extra = {}) {
  const session = user && { accessToken: user.token, user: user.session.user };
  const context = await browser.newContext({
    viewport, locale, baseURL: FRONT, ...extra,
    storageState: user && { cookies: [], origins: [{ origin: FRONT, localStorage: [{ name: 'noctaris-session', value: `__q_objt|${JSON.stringify(session)}` }] }] },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  return page;
}
const wait = (page, ms) => page.waitForTimeout(ms);
async function game(page) {
  await page.goto(`/#/game/${campaign}`);
  await page.locator('.map-stage').waitFor();
  await wait(page, 4500);
}
const panel = async (page, name) => {
  const tab = page.locator(`.sg-sidebar [role="tab"][aria-label="${name}"]`);
  if ((await tab.getAttribute('aria-selected')) !== 'true') await tab.click();
  await wait(page, 900);
};
const point = (page, x, y) => page.evaluate(([px, py]) => {
  const el = document.querySelector('.map-stage'), r = el.getBoundingClientRect();
  const k = Number(/scale\(([\d.]+)\)/.exec(el.style.transform)?.[1] ?? 1);
  return { x: r.left + px * k, y: r.top + py * k };
}, [x * CELL, y * CELL]);
const select = async (page, x, y, button = 'left') => { const p = await point(page, x + 0.5, y + 0.5); await page.mouse.click(p.x, p.y, { button }); await wait(page, 700); };
const parkMouse = (page) => page.mouse.move(800, 890);

let converter;
/** Saves as WebP (five times lighter than PNG). */
async function save(page, name, target = page, options = {}) {
  await page.evaluate(() => document.querySelectorAll('.q-notification').forEach((n) => { n.style.display = 'none'; }));
  const png = await target.screenshot({ ...options, animations: 'allow' });
  converter ??= await (await browser.newContext()).newPage();
  const url = await converter.evaluate(async (src) => {
    const img = new Image(); img.src = src; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0);
    return c.toDataURL('image/webp', 0.84);
  }, `data:image/png;base64,${png.toString('base64')}`);
  const data = Buffer.from(url.split(',')[1], 'base64');
  writeFileSync(new URL(`${name}.webp`, out), data);
  console.log(`  ${name} ${Math.round(data.length / 1024)} KB`);
}

const shots = {};
const shot = (name, run) => { shots[name] = run; };
const gmPage = async () => { pages.gm ??= await open(users.gm); return pages.gm; };
const playerPage = async () => { pages.player ??= await open(users.theo); return pages.player; };
const ctx = { lang, users, campaign, worldId, inn, crypt, maps, T, texts, open, gmPage, playerPage, game, panel, point, select, parkMouse, save, wait, FRONT };

await (await import('./shot-list.mjs')).default(shot, ctx);
let failed = 0;
for (const [name, run] of Object.entries(shots)) {
  if (!new RegExp(only).test(name)) continue;
  try { await run(); } catch (e) { failed++; console.log(`  FAILED ${name}: ${e.message.split('\n').slice(0, 3).join(' | ')}`); }
}
await browser.close();
console.log(failed ? `${failed} failed` : 'All done.');
process.exit(failed ? 1 : 0);
