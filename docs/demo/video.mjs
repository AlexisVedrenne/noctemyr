// The short presentation film, played by the app itself on the sample campaign (see README.md).
//   node docs/demo/video.mjs fr <folder>            every scene, as numbered frames with their times
//   node docs/demo/video.mjs en <folder> 'door'     only the scenes whose name matches
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from './browser.mjs';
import { CELL } from './layout.mjs';
import { accounts, seed } from './seed.mjs';
import { TEXTS } from './texts.mjs';

const lang = process.argv[2] === 'en' ? 'en' : 'fr';
const out = process.argv[3];
const only = new RegExp(process.argv[4] ?? '');
if (!out) throw new Error('Usage: node docs/demo/video.mjs fr|en <folder> [scenes]');
const API = process.env.DEMO_API ?? 'http://localhost:5099/api';
const FRONT = process.env.DEMO_FRONT ?? 'http://localhost:9100';
/**
 * The film is 1920 x 1080. MAP: the map alone, higher by the bar of the game, which the editing cuts off (video-edit.sh).
 * NEAR: the same picture from a smaller screen, so that sheets and panels can be read.
 */
const MAP = { width: 1920, height: 1132, scale: 1 }, NEAR = { width: 1536, height: 864, scale: 1.25 };
const locale = lang === 'en' ? 'en-US' : 'fr-FR';

const users = await accounts(API, locale, 'Demo-Password-123!');
const known = (await users.gm.get('/campaign/all')).owned.find((c) => c.name === TEXTS[lang].campaign[0]);
const campaign = known?.id ?? (await seed(users, lang, { music: false })).campaign;
const maps = await users.gm.get(`/map/${campaign}/all`);
const stage = (name) => maps.find((m) => m.name === TEXTS[lang].maps[name]).stages.find((s) => s.level === 0) ?? maps.find((m) => m.name === TEXTS[lang].maps[name]).stages[0];

// A real graphics card: the software renderer of the tests draws a few images per second.
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });

/** Page of a member (nobody: the sign-in page), with a visible pointer and room for a caption. */
async function open(user, path, { width, height, scale } = MAP) {
  const session = user && { accessToken: user.token, user: user.session.user };
  const storage = [{ name: 'noctaris:show-light-icons', value: '0' }, ...(user ? [{ name: 'noctaris-session', value: `__q_objt|${JSON.stringify(session)}` }] : [])];
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, locale, baseURL: FRONT, storageState: { cookies: [], origins: [{ origin: FRONT, localStorage: storage }] } });
  await context.addInitScript(overlay);
  const page = await context.newPage();
  await page.goto(path);
  if (user) { await page.locator('.map-stage').waitFor(); await page.waitForTimeout(4500); }
  return page;
}

/** Runs in the page: pointer, clicks, caption. Tooltips and notifications would only distract. */
function overlay() {
  addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style');
    style.textContent = `
      .q-tooltip, .q-notifications { display: none !important; }
      #film { position: fixed; inset: 0; z-index: 99999; pointer-events: none; }
      #film .pointer { position: absolute; left: 0; top: 0; width: 34px; height: 34px; opacity: 0; transition: opacity .25s; filter: drop-shadow(0 2px 3px #000a); }
      #film .ring { position: absolute; width: 64px; height: 64px; margin: -32px; border: 4px solid #FDC800; border-radius: 50%; animation: film-ring .5s ease-out forwards; }
      @keyframes film-ring { from { transform: scale(.2); opacity: 1; } to { transform: scale(1.15); opacity: 0; } }
      #film .caption { position: absolute; left: 50%; bottom: 4vw; translate: -50% 16px; padding: .95vw 2.1vw 1.05vw; border: 2px solid #FDC800; border-radius: 12px; background: #04080FF2;
        color: #fff; font: 400 2.6vw/1.15 'New Rocker', serif; white-space: nowrap; opacity: 0; transition: opacity .35s, translate .35s cubic-bezier(.2,.8,.2,1); }
      #film .caption.on { opacity: 1; translate: -50% 0; }
      .sg-show-ui { display: none !important; }
      #film .last { position: absolute; left: 0; right: 0; top: 63%; text-align: center; color: #fff; font: 400 3vw/1.3 'New Rocker', serif; opacity: 0; transition: opacity .6s; }
      #film .last b { display: block; margin-top: .5em; color: #FDC800; font-weight: 400; font-size: .8em; }
      #film .last small { position: fixed; left: 0; right: 0; bottom: 5vh; color: #B8C4DC; font: 400 1.25vw/1.4 'Inter', sans-serif; }
      #film .last.on { opacity: 1; }`;
    document.head.append(style);
    const film = Object.assign(document.createElement('div'), { id: 'film' });
    film.innerHTML = '<svg class="pointer" viewBox="0 0 24 24"><path d="M4 2v18l5-4.6 3 6.9 3.2-1.4-3-6.7H19z" fill="#fff" stroke="#04080F" stroke-width="1.5"/></svg><div class="caption"></div><div class="last"></div>';
    document.body.append(film);
    const pointer = film.querySelector('.pointer');
    addEventListener('mousemove', (e) => { pointer.style.transform = `translate(${e.clientX - 5}px, ${e.clientY - 3}px)`; }, true);
    addEventListener('mousedown', (e) => {
      const ring = Object.assign(document.createElement('div'), { className: 'ring' });
      Object.assign(ring.style, { left: `${e.clientX}px`, top: `${e.clientY}px` });
      film.append(ring); setTimeout(() => ring.remove(), 600);
    }, true);
    window.film = {
      pointer: (on) => { pointer.style.opacity = on ? 1 : 0; },
      last: (text, call, credit) => { const l = film.querySelector('.last'); l.textContent = text; l.append(Object.assign(document.createElement('b'), { textContent: call }), Object.assign(document.createElement('small'), { textContent: credit })); l.classList.add('on'); },
      caption: (text) => { const c = film.querySelector('.caption'); if (text) c.textContent = text; c.classList.toggle('on', !!text); },
    };
  });
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const at = new WeakMap();
const c = {
  lang, users, campaign, stage, open, wait, NEAR,
  /** Screen point of a place of the map, in cells. */
  point: (page, x, y) => page.evaluate(([px, py]) => {
    const el = document.querySelector('.map-stage'), r = el.getBoundingClientRect();
    const k = Number(/scale\(([\d.]+)\)/.exec(el.style.transform)?.[1] ?? 1);
    return { x: r.left + px * k, y: r.top + py * k };
  }, [x * CELL, y * CELL]),
  centre(page) { const v = page.viewportSize(); return { x: v.width / 2, y: v.height / 2 }; },
  /** Moves the pointer like a hand: slow, fast, slow. */
  async glide(page, to, ms = 600) {
    const from = at.get(page) ?? c.centre(page);
    const start = performance.now();
    for (let k = 0; k < 1;) {
      k = Math.min(1, (performance.now() - start) / ms);
      const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      await page.mouse.move(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e);
      await wait(8);
    }
    at.set(page, to);
  },
  async click(page, to, ms) { await c.glide(page, to, ms); await wait(80); await page.mouse.down(); await wait(60); await page.mouse.up(); },
  async middle(locator) { const b = await locator.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; },
  /** Brings a place of the map to the middle of the screen, closer. */
  async closeUp(page, x, y, steps) {
    const p = await c.point(page, x, y);
    await page.mouse.move(p.x, p.y);
    for (let i = 0; i < steps; i++) { await page.mouse.wheel(0, -100); await wait(30); }
    const from = await c.point(page, x, y);
    await page.mouse.move(from.x, from.y); await page.mouse.down({ button: 'middle' });
    await page.mouse.move(c.centre(page).x, c.centre(page).y, { steps: 8 }); await page.mouse.up({ button: 'middle' });
    await wait(500);
  },
  /** Saved like the app's own panel does: this is what every open page listens to. */
  async sky(target, changes) {
    const level = (await users.gm.get(`/map/${campaign}/all`)).flatMap((m) => m.stages).find((s) => s.id === target.id);
    await users.gm.put('/map/stage/save/config', { ...level, weatherWindAngle: 25, cloudDensity: 0, ...changes });
  },
  caption: (page, text) => page.evaluate((t) => window.film.caption(t), text ?? ''),
  last: (page, ...texts) => page.evaluate((list) => window.film.last(...list), texts),
  pointer: (page, on) => page.evaluate((v) => window.film.pointer(v), on),
};

/** Every image the browser draws during `run`, with its time: ffmpeg gives them back their rhythm. */
async function record(name, page, run) {
  const folder = join(out, name);
  rmSync(folder, { recursive: true, force: true }); mkdirSync(folder, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', (f) => {
    frames.push({ data: f.data, time: f.metadata.timestamp });
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 95, everyNthFrame: 1 });
  await run();
  await cdp.send('Page.stopScreencast');
  const list = ['ffconcat version 1.0'];
  frames.forEach((f, i) => {
    const file = `${String(i).padStart(4, '0')}.jpg`;
    writeFileSync(join(folder, file), Buffer.from(f.data, 'base64'));
    list.push(`file ${name}/${file}`, `duration ${((frames[i + 1]?.time ?? f.time + 1 / 60) - f.time).toFixed(5)}`);
  });
  writeFileSync(join(out, `${name}.ffconcat`), list.join('\n'));
  const seconds = frames.at(-1).time - frames[0].time;
  console.log(`  ${name}: ${seconds.toFixed(1)} s, ${Math.round(frames.length / seconds)} images/s`);
}

for (const [name, scene] of Object.entries((await import('./video-scenes.mjs')).default)) {
  if (!only.test(name)) continue;
  const { page, run } = await scene(c);
  await record(name, page, run);
  await page.context().close();
}
await browser.close();
