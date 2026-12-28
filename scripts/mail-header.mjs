// Draws the banner of the mails (moon and name of the app, in its own font) for the API.
// To run again when the name (productName), the logo or the colours change: node scripts/mail-header.mjs
// 558 = the 560 of the mail without its two borders. The browser is the one of tests/e2e ("npm ci" there first).
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const at = (path) => new URL(`../${path}`, import.meta.url);
const { chromium } = createRequire(at('tests/e2e/package.json'))('@playwright/test');
const name = JSON.parse(readFileSync(at('frontend/package.json'), 'utf8')).productName;
const logo = readFileSync(at('docs/public/logo.svg'), 'utf8');
const font = readFileSync(at('docs/public/fonts/NewRocker-400-latin.woff2')).toString('base64');

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 558, height: 128 }, deviceScaleFactor: 2 });
await page.setContent(`<style>
  @font-face { font-family: 'New Rocker'; src: url(data:font/woff2;base64,${font}); }
  body { margin: 0; height: 128px; display: flex; align-items: center; justify-content: center; gap: 16px;
         background: radial-gradient(420px 150px at 50% 120%, #10214A, #04080F); }
  svg { width: 60px; height: 60px; }
  span { font: 44px/1 'New Rocker'; color: #F3F5FA; }
</style>${logo}<span></span>`);
await page.locator('span').evaluate((el, text) => { el.textContent = text; }, name);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: fileURLToPath(at('backend/Noctaris/Services/Email/EmailTemplates/Html/header.jpg')), type: 'jpeg', quality: 90 });
await browser.close();
