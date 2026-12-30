// Official texts of the SRD 5.2.1 (features, feats, species traits, Metamagic, Eldritch Invocations), FR / EN,
// extracted from the two PDFs (CC-BY-4.0, Wizards of the Coast LLC). Loaded on demand: ~150 kB per language.
import { computed, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

/** n = name, t = paragraphs ("**Bold.**" run-in heads, "• " bullets), p = category / prerequisite line. */
export interface SrdText { n: string; t: string[]; p?: string }
type Texts = Record<string, SrdText>

const cache: Partial<Record<'fr' | 'en', Promise<Texts>>> = {}
function load(lang: 'fr' | 'en'): Promise<Texts> {
  cache[lang] ??= (lang === 'fr' ? import('./texts/fr.json') : import('./texts/en.json')).then((m) => m.default as Texts)
  return cache[lang]
}

/** The texts in the page's language (empty until loaded). */
export function useSrdTexts() {
  const { locale } = useI18n()
  const texts = shallowRef<Texts>({})
  watch(() => (locale.value === 'en' ? 'en' : 'fr'), (lang) => { void load(lang).then((t) => { texts.value = t }) }, { immediate: true })
  const ready = computed(() => Object.keys(texts.value).length > 0)
  return {
    texts,
    ready,
    /** Name of a text, its key's last part until loaded. */
    nameOf: (key: string) => texts.value[key]?.n ?? '',
    textOf: (key: string): SrdText | null => texts.value[key] ?? null,
  }
}

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
/** One paragraph as safe HTML: escaped, then the run-in head in bold. */
export function paragraphHtml(p: string): string {
  return escape(p).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
}

/** n = name, t = paragraphs ("|a|b|" = a table row, "**x**" bold), ct / r / cp / d = casting time, range, components, duration. */
export interface SpellText { n: string; t: string[]; ct: string; r: string; cp: string; d: string }
type SpellTexts = Record<string, SpellText>
const spellCache: Partial<Record<'fr' | 'en', Promise<SpellTexts>>> = {}
function loadSpells(lang: 'fr' | 'en'): Promise<SpellTexts> {
  spellCache[lang] ??= (lang === 'fr' ? import('./texts/spells.fr.json') : import('./texts/spells.en.json')).then((m) => m.default as SpellTexts)
  return spellCache[lang]
}
/** Spell texts in the page's language (~300 kB, loaded when the Spells tab opens). `needed`: false = not loaded yet. */
export function useSpellTexts(needed: () => boolean = () => true) {
  const { locale } = useI18n()
  const spells = shallowRef<SpellTexts>({})
  watch(() => (needed() ? (locale.value === 'en' ? 'en' : 'fr') : null), (lang) => { if (lang) void loadSpells(lang).then((t) => { spells.value = t }) }, { immediate: true })
  return {
    spellsReady: computed(() => Object.keys(spells.value).length > 0),
    spellName: (key: string) => spells.value[key]?.n ?? key,
    spellText: (key: string): SpellText | null => spells.value[key] ?? null,
  }
}

/** Paragraphs as blocks: consecutive "|…|" rows become one table (bold cells = header). */
export type TextBlock = { kind: 'p'; text: string } | { kind: 'table'; rows: { head: boolean; cells: string[] }[] }
export function textBlocks(paras: string[]): TextBlock[] {
  const out: TextBlock[] = []
  for (const p of paras) {
    if (p.startsWith('|')) {
      const cells = p.slice(1, -1).split('|')
      const head = cells.every((c) => !c || /^\*\*.*\*\*$/.test(c))
      const row = { head, cells: cells.map((c) => c.replace(/^\*\*|\*\*$/g, '')) }
      const last = out[out.length - 1]
      if (last?.kind === 'table') last.rows.push(row)
      else out.push({ kind: 'table', rows: [row] })
    } else out.push({ kind: 'p', text: p })
  }
  return out
}

/** n = name, ty = size / type / alignment line, f = [label, value] lines, x = sections { t title, i intro, e [name, text] }. */
export interface CreatureText { n: string; ty: string; f: [string, string][]; x: { t: string; i: string[]; e: [string, string][] }[] }
type CreatureTexts = Record<string, CreatureText>
const creatureCache: Partial<Record<'fr' | 'en', Promise<CreatureTexts>>> = {}
function loadCreatures(lang: 'fr' | 'en'): Promise<CreatureTexts> {
  creatureCache[lang] ??= (lang === 'fr' ? import('./texts/creatures.fr.json') : import('./texts/creatures.en.json')).then((m) => m.default as unknown as CreatureTexts)
  return creatureCache[lang]
}
/** Stat block texts in the page's language (~400 kB, loaded when a creature is shown). `needed`: false = not loaded yet. */
export function useCreatureTexts(needed: () => boolean = () => true) {
  const { locale } = useI18n()
  const creatures = shallowRef<CreatureTexts>({})
  watch(() => (needed() ? (locale.value === 'en' ? 'en' : 'fr') : null), (lang) => { if (lang) void loadCreatures(lang).then((t) => { creatures.value = t }) }, { immediate: true })
  return {
    creaturesReady: computed(() => Object.keys(creatures.value).length > 0),
    creatureName: (key: string) => creatures.value[key]?.n ?? key,
    creatureText: (key: string): CreatureText | null => creatures.value[key] ?? null,
  }
}
