<template>
  <div ref="root" class="doc-reader" @keydown="onKeydown">
    <div v-if="loading" class="doc-wait" role="status">
      <q-spinner-dots color="primary" size="32px" />
      <span class="sr-only">{{ t('docReader.loading') }}</span>
    </div>
    <p v-else-if="error" class="doc-note" role="alert">{{ t('docReader.error') }}</p>
    <p v-else-if="!html" class="doc-note">{{ t('docReader.empty') }}</p>

    <template v-else>
      <!-- Sticky bar: table of contents, current section, search in the page -->
      <div class="doc-bar" :class="{ 'is-searching': searchOpen }">
        <div v-if="toc.length" ref="tocWrap" class="doc-toc-wrap">
          <button
            type="button"
            class="doc-toc-btn"
            :aria-expanded="tocOpen"
            :aria-controls="`${uid}-toc`"
            @click="tocOpen = !tocOpen"
          >
            <q-icon name="mdi-format-list-bulleted" size="16px" />
            <span class="doc-toc-label">{{ t('docReader.toc') }}</span>
            <span v-if="currentTitle" class="doc-toc-current">{{ currentTitle }}</span>
            <q-icon :name="tocOpen ? 'mdi-chevron-up' : 'mdi-chevron-down'" size="16px" />
          </button>
          <nav v-show="tocOpen" :id="`${uid}-toc`" class="doc-toc" :aria-label="t('docReader.toc')">
            <ul>
              <li v-for="h in toc" :key="h.id" :class="`doc-toc-l${h.level}`">
                <a
                  :href="`#${h.id}`"
                  :aria-current="h.id === currentId ? 'location' : undefined"
                  @click.prevent="goTo(h.id)"
                >{{ h.title }}</a>
              </li>
            </ul>
          </nav>
        </div>
        <span v-else class="doc-bar-fill" />

        <div v-if="searchOpen" class="doc-search" role="search">
          <q-icon name="mdi-magnify" size="16px" class="doc-search-icon" />
          <input
            ref="searchInput"
            v-model="query"
            type="search"
            class="doc-search-input"
            :placeholder="t('docReader.searchPlaceholder')"
            :aria-label="t('docReader.search')"
            @keydown.enter.prevent="step($event.shiftKey ? -1 : 1)"
          />
          <span class="doc-search-count" aria-live="polite">{{ countLabel }}</span>
          <q-btn flat round dense size="sm" icon="mdi-chevron-up" :disable="!matches.length" :aria-label="t('docReader.previous')" @click="step(-1)" />
          <q-btn flat round dense size="sm" icon="mdi-chevron-down" :disable="!matches.length" :aria-label="t('docReader.next')" @click="step(1)" />
          <q-btn flat round dense size="sm" icon="mdi-close" :aria-label="t('docReader.closeSearch')" @click="closeSearch" />
        </div>
        <q-btn
          v-else
          flat round dense size="sm"
          icon="mdi-magnify"
          class="doc-search-open"
          :aria-label="t('docReader.search')"
          @click="openSearch"
        >
          <q-tooltip class="sg-pop">{{ t('docReader.searchTip') }}</q-tooltip>
        </q-btn>
      </div>

      <!-- markdownToHtml sanitizes its output -->
      <div ref="content" class="doc-content" v-html="html" />
    </template>
  </div>
</template>

<script lang="ts">
/** Reading places by key (module state: kept while the page is open). */
const places = new Map<string, { index: number; delta: number }>();
</script>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import { useI18n } from 'vue-i18n';
import { markdownToHtml } from 'src/utils/markdownToHtml';
import { useReducedMotion } from 'src/composables/ui/useReducedMotion';

/**
 * Shared documentation reader (game system rules today, the "Rules" tab of the game later):
 * sanitized Markdown, a sticky bar with the table of contents (h2 / h3, current section
 * followed while scrolling) and a search in the page (Ctrl + F inside the reader).
 * It is its own scroll area: give it a height (flex child or fixed).
 * With `memoryKey`, the reading place is kept while the page stays open (section + offset,
 * so it survives a width change) and found again when a reader with the same key mounts.
 */
const props = defineProps<{
  markdown: string;
  loading?: boolean;
  error?: boolean;
  memoryKey?: string;
}>();

interface TocEntry { id: string; title: string; level: 2 | 3 }

const { t } = useI18n();
const { reduced } = useReducedMotion();
const uid = `doc-${Math.random().toString(36).slice(2, 8)}`;

const root = ref<HTMLElement | null>(null);
const content = ref<HTMLElement | null>(null);
const tocWrap = ref<HTMLElement | null>(null);
const searchInput = ref<HTMLInputElement | null>(null);

const html = computed(() => markdownToHtml(props.markdown));
const toc = ref<TocEntry[]>([]);
const tocOpen = ref(false);
const currentId = ref<string | null>(null);
const currentTitle = computed(() => toc.value.find((h) => h.id === currentId.value)?.title ?? '');

// ── Table of contents ─────────────────────────────────────────────────────────

function slug(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section';
}

/** Ids on the headings of the rendered page, then the list (ids unique within the reader). */
function buildToc() {
  const el = content.value;
  if (!el) { toc.value = []; return; }
  const seen = new Set<string>();
  const list: TocEntry[] = [];
  el.querySelectorAll<HTMLElement>('h2, h3').forEach((h) => {
    const title = (h.textContent ?? '').trim();
    let id = `${uid}-${slug(title)}`;
    for (let n = 2; seen.has(id); n++) id = `${uid}-${slug(title)}-${n}`;
    seen.add(id);
    h.id = id;
    h.tabIndex = -1;
    list.push({ id, title, level: h.tagName === 'H2' ? 2 : 3 });
  });
  toc.value = list;
  updateCurrent();
}

function barHeight(): number {
  return root.value?.querySelector<HTMLElement>('.doc-bar')?.offsetHeight ?? 0;
}

/** Top of an element inside the scroll area. */
function topOf(el: Element): number {
  const r = root.value!;
  return el.getBoundingClientRect().top - r.getBoundingClientRect().top + r.scrollTop;
}

/** Current section = last heading above the bar's bottom edge. */
function updateCurrent() {
  const r = root.value;
  if (!r || !toc.value.length) { currentId.value = null; return; }
  const limit = r.scrollTop + barHeight() + 12;
  let id: string | null = null;
  for (const h of toc.value) {
    const el = document.getElementById(h.id);
    if (el && topOf(el) <= limit) id = h.id; else break;
  }
  currentId.value = id ?? toc.value[0]?.id ?? null;
}

let scrollFrame = 0;
function onScroll() {
  if (scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => { scrollFrame = 0; updateCurrent(); rememberPlace(); });
}

/** Place = index of the current heading (ids change between mounts) + offset from it. */
function rememberPlace() {
  const r = root.value;
  if (!props.memoryKey || !r || !html.value) return;
  const index = toc.value.findIndex((h) => h.id === currentId.value);
  const el = index >= 0 ? document.getElementById(toc.value[index]!.id) : null;
  places.set(props.memoryKey, { index, delta: el ? r.scrollTop - topOf(el) : r.scrollTop });
}

function restorePlace() {
  const r = root.value;
  if (!r) return;
  const place = props.memoryKey ? places.get(props.memoryKey) : undefined;
  const h = place && place.index >= 0 ? toc.value[place.index] : undefined;
  const el = h ? document.getElementById(h.id) : null;
  r.scrollTop = place ? (el ? topOf(el) : 0) + place.delta : 0;
  updateCurrent();
}

function scrollToY(y: number) {
  root.value?.scrollTo({ top: Math.max(0, y), behavior: reduced.value ? 'auto' : 'smooth' });
}

function goTo(id: string) {
  const el = document.getElementById(id);
  if (!el || !root.value) return;
  tocOpen.value = false;
  scrollToY(topOf(el) - barHeight() - 8);
  currentId.value = id;
  el.focus({ preventScroll: true });
}

function onOutside(e: PointerEvent) {
  if (tocWrap.value && !tocWrap.value.contains(e.target as Node)) tocOpen.value = false;
}
watch(tocOpen, (open) => {
  if (open) document.addEventListener('pointerdown', onOutside, true);
  else document.removeEventListener('pointerdown', onOutside, true);
});

// ── Search in the page ────────────────────────────────────────────────────────

const HL_ALL = 'doc-search';
const HL_CURRENT = 'doc-search-current';
const canHighlight = typeof CSS !== 'undefined' && 'highlights' in CSS && typeof Highlight !== 'undefined';

const searchOpen = ref(false);
const query = ref('');
const matches = ref<Range[]>([]);
const index = ref(0);

const countLabel = computed(() => {
  if (!query.value.trim()) return '';
  return matches.value.length
    ? t('docReader.count', { n: index.value + 1, total: matches.value.length })
    : t('docReader.noMatch');
});

/** Lower case and no accents, one character for one (indexes stay those of the text). */
function fold(text: string): string {
  let out = '';
  for (const c of text) {
    const f = c.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    out += f.length === c.length ? f : c;
  }
  return out;
}

function clearHighlights() {
  if (!canHighlight) return;
  CSS.highlights.delete(HL_ALL);
  CSS.highlights.delete(HL_CURRENT);
}

function search() {
  const el = content.value;
  const q = fold(query.value.trim());
  const found: Range[] = [];
  if (el && q) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = fold(node.nodeValue ?? '');
      for (let at = text.indexOf(q); at !== -1; at = text.indexOf(q, at + q.length)) {
        const range = new Range();
        range.setStart(node, at);
        range.setEnd(node, at + q.length);
        found.push(range);
      }
    }
  }
  matches.value = found;
  // Keep the first match below the current place in the page.
  const r = root.value;
  const top = r ? r.scrollTop + barHeight() : 0;
  const next = found.findIndex((range) => r && range.getBoundingClientRect().top - r.getBoundingClientRect().top + r.scrollTop >= top);
  index.value = next === -1 ? 0 : next;
  paint(true);
}

function paint(scroll: boolean) {
  clearHighlights();
  const current = matches.value[index.value];
  if (canHighlight && matches.value.length) {
    CSS.highlights.set(HL_ALL, new Highlight(...matches.value));
    if (current) CSS.highlights.set(HL_CURRENT, new Highlight(current));
  }
  if (scroll && current && root.value) {
    const r = root.value;
    const y = current.getBoundingClientRect().top - r.getBoundingClientRect().top + r.scrollTop;
    const visibleTop = r.scrollTop + barHeight();
    if (y < visibleTop + 8 || y > r.scrollTop + r.clientHeight - 40) scrollToY(y - (r.clientHeight - barHeight()) / 3 - barHeight());
  }
}

function step(dir: 1 | -1) {
  const n = matches.value.length;
  if (!n) return;
  index.value = (index.value + dir + n) % n;
  paint(true);
}

let searchTimer: ReturnType<typeof setTimeout> | undefined;
watch(query, () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(search, 150);
});

async function openSearch() {
  searchOpen.value = true;
  await nextTick();
  searchInput.value?.focus();
  searchInput.value?.select();
}

function closeSearch() {
  searchOpen.value = false;
  query.value = '';
  matches.value = [];
  clearHighlights();
  root.value?.querySelector<HTMLElement>('.doc-search-open')?.focus();
}

/** Ctrl / Cmd + F inside the reader = its search; Escape closes the menu, then the search, before the window. */
function onKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f' && html.value) {
    e.preventDefault();
    void openSearch();
    return;
  }
  if (e.key !== 'Escape') return;
  if (tocOpen.value) {
    e.stopPropagation();
    tocOpen.value = false;
    root.value?.querySelector<HTMLElement>('.doc-toc-btn')?.focus();
  } else if (searchOpen.value) {
    e.stopPropagation();
    closeSearch();
  }
}

// ── Life cycle ────────────────────────────────────────────────────────────────

watch([html, () => props.loading, () => props.error], async () => {
  tocOpen.value = false;
  await nextTick();
  buildToc();
  restorePlace();
  if (searchOpen.value && query.value.trim()) search(); else { matches.value = []; clearHighlights(); }
}, { flush: 'post' });

onMounted(() => {
  root.value?.addEventListener('scroll', onScroll, { passive: true });
  void nextTick(() => { buildToc(); if (html.value) restorePlace(); });
});

onBeforeUnmount(() => {
  root.value?.removeEventListener('scroll', onScroll);
  document.removeEventListener('pointerdown', onOutside, true);
  cancelAnimationFrame(scrollFrame);
  clearTimeout(searchTimer);
  clearHighlights();
});

defineExpose({ goTo, openSearch });
</script>

<style scoped>
.doc-reader {
  --dr-gold: var(--sd-gold, #FDC800);
  --dr-gold-line: var(--sd-gold-line, #B38D00);
  --dr-ink: var(--sd-ink, #F3F5FA);
  --dr-muted: var(--sd-ink-muted, #AEB9D3);
  --dr-line: var(--sd-line, rgba(253, 200, 0, 0.18));
  --dr-line-soft: var(--sd-line-soft, rgba(255, 255, 255, 0.08));
  --dr-night: var(--sd-night-1, #0A1630);
  /* Fonts of the window (--sd-*) or of the game (--font-*). */
  --dr-display: var(--sd-display, var(--font-display, 'New Rocker', Georgia, serif));
  --dr-mono: var(--sd-mono, var(--font-mono, 'IBM Plex Mono', ui-monospace, monospace));
  /* Flat buttons and spinner take the gold, also in the game (old identity colours them in indigo). */
  --color-primary: var(--dr-gold);
  --color-primary-soft: transparent;
  --q-primary: var(--dr-gold);
  position: relative;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  container: doc / inline-size;
  overscroll-behavior: contain;
  color: #DCE3F2;
}
.doc-wait { display: grid; place-items: center; padding: 32px; }
.doc-note { margin: 16px 0; color: var(--dr-muted); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

/* Sticky bar */
.doc-bar {
  position: sticky; top: 0; z-index: 2;
  display: flex; align-items: center; gap: 8px;
  min-height: 44px; padding: 6px 8px;
  background: var(--dr-night);
  border-bottom: 1px solid var(--dr-line);
}
.doc-bar-fill { flex: 1; }
.doc-toc-wrap { position: relative; flex: 1; min-width: 0; }
.doc-toc-btn {
  display: flex; align-items: center; gap: 6px; max-width: 100%;
  padding: 6px 10px; border: 1px solid var(--dr-line); border-radius: 4px;
  background: transparent; color: var(--dr-ink); font: inherit; font-size: 0.8125rem; cursor: pointer;
}
.doc-toc-btn:hover, .doc-toc-btn[aria-expanded="true"] { border-color: var(--dr-gold-line); }
.doc-toc-btn:focus-visible { outline: 2px solid var(--dr-gold); outline-offset: 2px; }
.doc-toc-label { font-family: var(--dr-mono); text-transform: uppercase; letter-spacing: 0.08em; font-size: 0.6875rem; color: var(--dr-gold); }
.doc-toc-current { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dr-muted); }
.doc-toc {
  position: absolute; top: calc(100% + 6px); left: 0; z-index: 3;
  width: min(360px, 100%); max-height: min(60vh, 420px); overflow-y: auto;
  padding: 6px; border: 1px solid var(--dr-gold-line); border-radius: 4px;
  background: var(--dr-night); box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
}
.doc-toc ul { list-style: none; margin: 0; padding: 0; }
.doc-toc a {
  display: block; padding: 5px 8px; border-radius: 3px;
  color: var(--dr-ink); text-decoration: none; font-size: 0.8125rem; line-height: 1.4;
}
.doc-toc-l3 a { padding-left: 22px; color: var(--dr-muted); font-size: 0.78rem; }
.doc-toc a:hover, .doc-toc a:focus-visible { background: rgba(253, 200, 0, 0.08); outline: none; }
.doc-toc a[aria-current] { color: var(--dr-gold); box-shadow: inset 2px 0 0 var(--dr-gold); }

.doc-search { display: flex; align-items: center; gap: 2px; flex: 1; min-width: 0; max-width: 340px; margin-left: auto; }
.doc-search-icon { color: var(--dr-muted); margin-right: 4px; }
.doc-search-input {
  flex: 1; min-width: 60px; padding: 6px 8px;
  border: 1px solid var(--dr-line); border-radius: 4px;
  background: rgba(4, 8, 15, 0.6); color: var(--dr-ink); font: inherit; font-size: 0.8125rem;
}
.doc-search-input:focus,
.doc-search-input:focus-visible { outline: none; border-color: var(--dr-gold); box-shadow: 0 0 0 1px var(--dr-gold); }
.doc-search-count { min-width: 4.5em; padding: 0 4px 0 8px; text-align: center; font-family: var(--dr-mono); font-size: 0.75rem; color: var(--dr-muted); white-space: nowrap; }
.doc-search-open { margin-left: auto; color: var(--dr-muted); }

/* Page */
.doc-content { padding: 16px 20px 24px; line-height: 1.7; }
.doc-content :deep(p) { margin: 0 0 0.7em; color: inherit; }
.doc-content :deep(h1) { display: none; }
.doc-content :deep(h2) { font-family: var(--dr-display); font-weight: 400; font-size: 1.2rem; color: var(--dr-gold); margin: 1.2em 0 0.4em; scroll-margin-top: 56px; }
.doc-content :deep(h2:first-child), .doc-content :deep(h1 + h2) { margin-top: 0; }
.doc-content :deep(h3) { font-family: var(--dr-mono); font-size: 0.9rem; font-weight: 600; letter-spacing: 0.02em; color: var(--dr-ink); margin: 0.9em 0 0.3em; scroll-margin-top: 56px; }
.doc-content :deep(h2:focus), .doc-content :deep(h3:focus) { outline: none; }
.doc-content :deep(strong) { color: var(--dr-ink); }
.doc-content :deep(em), .doc-content :deep(a) { color: var(--dr-gold); overflow-wrap: anywhere; }
.doc-content :deep(ul), .doc-content :deep(ol) { padding-left: 1.4rem; margin: 0.4em 0 0.7em; }
.doc-content :deep(blockquote) { border-left: 2px solid var(--dr-gold-line); padding-left: 12px; color: var(--dr-muted); margin: 0.5em 0; }
.doc-content :deep(table) { width: 100%; border-collapse: collapse; margin: 0.4em 0 0.9em; font-size: 0.875rem; }
.doc-content :deep(th), .doc-content :deep(td) { text-align: left; padding: 5px 8px; border-bottom: 1px solid var(--dr-line-soft); vertical-align: top; }
.doc-content :deep(th) { color: var(--dr-gold); font-weight: 600; border-bottom-color: var(--dr-gold-line); }
.doc-content :deep(hr) { border: none; border-top: 1px solid var(--dr-line); margin: 0.8em 0; }
/* Narrow reader (small screen, side panel): the search takes the bar, wide tables scroll on their own. */
@container doc (max-width: 560px) {
  .doc-bar.is-searching .doc-toc-wrap { flex: 0 0 auto; }
  .doc-bar.is-searching .doc-toc-label,
  .doc-bar.is-searching .doc-toc-current { display: none; }
  .doc-search { max-width: none; }
  .doc-search-count { min-width: 3.5em; padding-left: 4px; }
  .doc-content { padding: 12px 14px 20px; }
  .doc-content :deep(table) { display: block; overflow-x: auto; }
}
.doc-content :deep(code) { font-family: var(--dr-mono); font-size: 0.85em; padding: 1px 4px; border-radius: 3px; background: rgba(255, 255, 255, 0.06); }
</style>

<style>
/* Search matches (CSS Custom Highlight API: no change to the page's DOM). */
::highlight(doc-search) { background-color: rgba(253, 200, 0, 0.28); color: inherit; }
::highlight(doc-search-current) { background-color: #FDC800; color: #04080F; }
</style>
