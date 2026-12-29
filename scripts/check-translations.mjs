// Every French server message a user can read needs its English in backend/Noctaris/Localization:
// EnglishMessages.cs, or a pattern of MessageTranslator.cs for a message built with values.
//
//   node scripts/check-translations.mjs         exit 1 when one is missing
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'backend/Noctaris');
const SKIP_DIRS = new Set(['bin', 'obj', 'Migrations', 'uploads', 'data', 'wwwroot', 'Localization', 'Srd5e']);
// French on purpose: written in both languages on the spot, or never shown to a user.
const SKIP_FILES = new Map([
  ['Program.cs', 'developer page (Swagger)'],
  ['Data/Model/SeedData.cs', 'conditions, translated by the page (conditionLabel)'],
  ['Entities/Characters/CharacterType.cs', 'both languages'],
  ['GameSystems/GenericGameSystem.cs', 'default names in both languages; its messages are AppException, still checked'],
  ['Services/Auth/AccountMails.cs', 'both languages'],
  ['Services/Email/MailRenderer.cs', 'both languages'],
  ['Services/Combat/CombatHpService.cs', 'both languages; its messages are AppException, still checked'],
  ['Services/Combat/CombatInitiative.cs', 'both languages; its messages are AppException, still checked'],
]);
const PROPER_NAMES = new Set(['Les Cendres']);

const LITERAL = /(?<![\w"\\])(?:\$@|@\$|\$|@)?"((?:[^"\\]|\\.)*)"/g;
const FRENCH = /[àâçéèêëîïôûùœ]|\b(?:le|la|les|est|pas|un|une|des|du|de|dans|votre|cette|ce|aucun|aucune|introuvable|invalide|requis|avec|sans|pour|trop|non)\b/i;
// Whatever the words, what these carry reaches a user.
const SHOWN = /\b(?:AppException|HubException)\(|\bmessage = /;
// Programming errors: logged, the user gets the generic message.
const INTERNAL = /\bnew (?:Exception|ArgumentNullException|InvalidOperationException)\(|\bLog(?:Information|Warning|Error|Debug|Critical)\(/;

const unescape = (s) => s.replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\(["\\])/g, '$1');
const read = (path) => readFileSync(join(root, path), 'utf8');
const exact = new Set([...read('Localization/EnglishMessages.cs').matchAll(/\["((?:[^"\\]|\\.)*)"\]\s*=/g)].map((m) => unescape(m[1])));
const patterns = [...read('Localization/MessageTranslator.cs').matchAll(/new Regex\(@"([^"]*)"/g)].map((m) => new RegExp(m[1]));
if (!exact.size || !patterns.length) throw new Error('Localization files not understood: update this script.');

// A value of an interpolated message can be a number or a name: "1" fits both kinds of pattern.
const translated = (s) => exact.has(s) || patterns.some((p) => p.test(s.replace(/\{[^{}]*\}/g, '1')));

const missing = [];
let checked = 0;
(function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) { if (!SKIP_DIRS.has(entry.name)) walk(path); continue; }
    if (!entry.name.endsWith('.cs')) continue;
    const file = relative(root, path).replaceAll('\\', '/');
    readFileSync(path, 'utf8').split(/\r?\n/).forEach((line, i) => {
      const code = line.trim();
      if (/^(?:\/\/|\*|\[(?:Http|Route))/.test(code) || INTERNAL.test(code)) return;
      const shown = SHOWN.test(code);
      if (!shown && SKIP_FILES.has(file)) return;
      for (const [, raw] of code.replace(/\s\/\/ .*$/, '').matchAll(LITERAL)) {
        const text = unescape(raw);
        // One word without an accent (a key, a role) is not a message.
        if (PROPER_NAMES.has(text) || (!text.includes(' ') && !/[àâçéèêëîïôûùœ]/i.test(text))) continue;
        if (!shown && !FRENCH.test(text)) continue;
        checked++;
        if (!translated(text)) missing.push(`${file}:${i + 1}  ${text}`);
      }
    });
  }
})(root);

if (missing.length) {
  console.error(`${missing.length} server message(s) without an English version (backend/Noctaris/Localization):\n  ${missing.join('\n  ')}`);
  process.exit(1);
}
console.log(`Server messages: ${checked} checked, all have their English.`);
