// File size rule: 400 lines at most per source file (backend .cs, frontend .ts / .vue / .css / .scss).
// Files that were already longer are listed with their size in file-size-baseline.json: they may only shrink.
//
//   node scripts/check-file-size.mjs            check (exit 1 when a file breaks the rule)
//   node scripts/check-file-size.mjs --update   lower the baseline after a split (never raises it)
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX = 400;
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const baselinePath = join(root, 'scripts/file-size-baseline.json');
const SOURCES = [
  { dir: 'backend/Noctaris', ext: /\.cs$/ },
  { dir: 'frontend/src', ext: /\.(ts|vue|css|scss)$/ },
];
const SKIP_DIRS = new Set(['bin', 'obj', 'node_modules', 'Migrations', 'uploads', 'data']);
// Generated data tables, never edited by hand.
const GENERATED = new Set([
  'backend/Noctaris/GameSystems/Srd5e/Srd5eSpells.cs',
  'backend/Noctaris/GameSystems/Srd5e/Srd5eCreatures.cs',
  'frontend/src/game-systems/srd5e/spells.ts',
  'frontend/src/game-systems/srd5e/creatures.ts',
]);

function* walk(dir, ext) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) yield* walk(path, ext);
    } else if (ext.test(entry.name)) yield path;
  }
}

function lineCount(path) {
  const text = readFileSync(path, 'utf8');
  return text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
}

const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
const long = {};
const errors = [];
let shrunk = 0;
for (const { dir, ext } of SOURCES) {
  for (const path of walk(join(root, dir), ext)) {
    const file = relative(root, path).replaceAll('\\', '/');
    if (GENERATED.has(file)) continue;
    const lines = lineCount(path);
    if (lines <= MAX) continue;
    long[file] = lines;
    const allowed = baseline[file];
    if (allowed === undefined) errors.push(`${file}: ${lines} lines (max ${MAX}). Split it by responsibility.`);
    else if (lines > allowed) errors.push(`${file}: ${lines} lines, was ${allowed}. A long file may only shrink: move a part out first.`);
  }
}
for (const file of Object.keys(baseline)) if ((long[file] ?? 0) < baseline[file]) shrunk++;

if (errors.length > 0) {
  console.error(errors.join('\n'));
  process.exit(1);
}
if (process.argv.includes('--update')) {
  const sorted = Object.fromEntries(Object.entries(long).sort(([a], [b]) => a.localeCompare(b, 'en')));
  writeFileSync(baselinePath, `${JSON.stringify(sorted, null, 2)}\n`);
  console.log(`Baseline updated: ${Object.keys(sorted).length} long file(s) left.`);
} else {
  console.log(`File sizes OK. ${Object.keys(long).length} long file(s) left to split.`);
  if (shrunk > 0) console.log(`${shrunk} file(s) shrank: run with --update to keep the gain.`);
}
