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
