// Before each build: same pages in both languages, every page in the menu, every screenshot present and used.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MENU } from './.vitepress/sidebar.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
const problems = [];
const pages = Object.fromEntries(['en', 'fr'].map((lang) => [lang, walk(join(root, lang)).map((p) => relative(join(root, lang), p).replaceAll('\\', '/')).sort()]));
for (const [a, b] of [['en', 'fr'], ['fr', 'en']]) for (const p of pages[a]) if (!pages[b].includes(p)) problems.push(`${b}/${p} is missing (exists in ${a})`);

const menu = Object.values(MENU).flat().flatMap(([, , list]) => list.map(([path]) => (path.endsWith('/') ? `${path}index.md` : `${path}.md`)));
for (const p of menu) if (!pages.en.includes(p)) problems.push(`en/${p} is in the menu but does not exist`);
for (const p of pages.en) if (p !== 'index.md' && !menu.includes(p)) problems.push(`en/${p} is not in the menu`);

for (const lang of ['en', 'fr']) {
  const used = new Set();
  for (const p of pages[lang]) {
    const text = readFileSync(join(root, lang, p), 'utf8');
    for (const [, name] of text.matchAll(/<Shot name="([^"]+)"/g)) {
      used.add(name);
      if (!existsSync(join(root, 'public/shots', lang, `${name}.webp`))) problems.push(`${lang}/${p}: no screenshot "${name}"`);
    }
  }
  const dir = join(root, 'public/shots', lang);
  if (existsSync(dir)) for (const f of readdirSync(dir)) if (!used.has(f.replace('.webp', ''))) problems.push(`shots/${lang}/${f} is not used`);
}
if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log(`Docs OK: ${pages.en.length} pages in each language.`);
