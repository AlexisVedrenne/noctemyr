<template>
  <section ref="stageEl" class="stage" :class="{ 'stage--still': reduced }" :aria-labelledby="titleId" @pointermove="moveLantern">
    <!-- Scenery: the new table opens in a circle over the old one, which steps back. -->
    <div ref="hostEl" class="scene-host">
      <div v-for="l in layers" :key="l.uid" :ref="(el) => setSlot(l.uid, el)" class="scene-slot">
        <AmbianceScene :ambiance="l.ambiance" :cover-url="l.coverUrl" parallax />
      </div>
    </div>
    <div ref="lanternEl" class="lantern" aria-hidden="true" />
    <div ref="dimEl" class="dim" aria-hidden="true" />
    <div class="veil" aria-hidden="true" />
    <div class="grain" aria-hidden="true" />

    <div class="stage-body">
      <div v-if="table" :key="table.id" class="stage-text">
        <div class="kicker">
          <span>{{ isFirst ? t('home.stage.lastTable') : t('home.stage.selected') }}</span>
          <span class="seuil-chip" :class="`seuil-chip--${table.status}`"><span class="dot" />{{ t(`home.status.${table.status}`) }}</span>
          <span v-if="table.role === 'gm'" class="seuil-chip seuil-chip--gm">{{ t('home.stage.gm') }}</span>
          <span v-else class="seuil-chip seuil-chip--player">
            {{ table.gmName ? t('home.stage.playerOf', { name: table.gmName }) : t('home.stage.player') }}
          </span>
        </div>
        <h1 :id="titleId" class="stage-title" :aria-label="table.name">
          <template v-for="(w, wi) in titleWords" :key="wi">
            <span class="w" aria-hidden="true"><span v-for="l in w" :key="l.i" class="l" :style="{ '--i': l.i }">{{ l.ch }}</span></span>
            <template v-if="wi < titleWords.length - 1">{{ ' ' }}</template>
          </template>
        </h1>
        <svg class="flourish" viewBox="0 0 280 18" aria-hidden="true">
          <path d="M0 9 H110 M170 9 H280 M140 1 L148 9 L140 17 L132 9 Z M118 9 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 M154 9 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0" fill="none" stroke="currentColor" stroke-width="1.5" />
        </svg>
        <div class="stage-meta swap-in">
          <span v-if="table.worldName"><q-icon name="mdi-earth" size="16px" />{{ table.worldName }}</span>
          <span v-if="table.system"><q-icon name="mdi-dice-multiple" size="16px" />{{ table.system }}</span>
          <span v-if="when"><q-icon name="mdi-clock-outline" size="16px" />{{ t('home.stage.updated', { when }) }}</span>
        </div>
        <p v-if="table.description" class="stage-pitch swap-in">{{ table.description }}</p>
        <div class="stage-actions swap-in">
          <q-btn unelevated no-caps color="primary" size="lg" icon="mdi-play" class="seuil-gleam cta" :label="ctaLabel" @click="$emit('play', table.id)" />
          <q-btn v-if="table.worldId" outline no-caps icon="mdi-book-open-variant" class="ghost" :label="t('home.stage.world')" @click="$emit('world', table.worldId)" />
          <q-btn v-if="table.role === 'gm'" outline round icon="mdi-cog" class="ghost ghost--icon" :aria-label="t('home.stage.settings')" @click="$emit('settings', table.id)">
            <q-tooltip>{{ t('home.stage.settings') }}</q-tooltip>
          </q-btn>
        </div>
      </div>

      <!-- No table yet: a welcome on the default scenery. -->
      <div v-else class="stage-text">
        <div class="kicker"><span>{{ t('home.stage.welcome') }}</span></div>
        <h1 :id="titleId" class="stage-title stage-title--plain">{{ t('home.stage.welcomeTitle') }}</h1>
        <svg class="flourish" viewBox="0 0 280 18" aria-hidden="true">
          <path d="M0 9 H110 M170 9 H280 M140 1 L148 9 L140 17 L132 9 Z M118 9 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 M154 9 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0" fill="none" stroke="currentColor" stroke-width="1.5" />
        </svg>
        <p class="stage-pitch">{{ hasWorld ? t('home.stage.welcomeGm') : t('home.stage.welcomeNoWorld') }}</p>
        <p class="stage-hint">{{ t('home.stage.welcomeJoin') }}</p>
        <div class="stage-actions">
          <q-btn v-if="hasWorld" unelevated no-caps color="primary" size="lg" icon="mdi-plus" class="seuil-gleam cta" :label="t('home.createCampaign')" @click="$emit('new-campaign')" />
          <q-btn v-else unelevated no-caps color="primary" size="lg" icon="mdi-earth-plus" class="seuil-gleam cta" :label="t('home.createWorld')" @click="$emit('new-world')" />
        </div>
      </div>

      <aside v-if="table && party.length" :key="`party-${table.id}`" class="party" :aria-labelledby="`${titleId}-party`">
        <h2 :id="`${titleId}-party`">{{ t('home.stage.party') }} <small>{{ t('home.stage.partyCount', party.length) }}</small></h2>
        <ul>
          <li v-for="(m, i) in party" :key="m.id" :style="{ '--i': i }">
            <span class="portrait" :style="{ background: m.color }" aria-hidden="true">
              <img v-if="m.portraitUrl" :src="m.portraitUrl" alt="" loading="lazy" />
              <template v-else>{{ m.initial }}</template>
            </span>
            <span class="who">
              <b>{{ m.name }}</b>
              <span>{{ m.mine ? t('home.stage.yours') : t('home.stage.playedBy', { name: m.playedBy }) }}</span>
            </span>
          </li>
        </ul>
      </aside>
    </div>

    <div class="reel" role="group" :aria-label="t('home.stage.reelLabel')">
      <span v-if="reel.length" class="reel-label" aria-hidden="true">{{ t('home.stage.reel') }}</span>
      <button
        v-for="tb in reel"
        :key="tb.id"
        type="button"
        class="reel-item tilt"
        :aria-pressed="tb.id === table?.id"
        :data-lift="tb.id === table?.id"
        :aria-label="t('home.stage.reelItem', { name: tb.name, role: roleLabel(tb), status: t(`home.status.${tb.status}`) })"
        @click="pick(tb, $event)"
      >
        <span class="frame"><AmbianceScene :ambiance="tb.ambiance" :cover-url="tb.coverId ? mediaUrl(tb.coverId, true) : null" mini /></span>
        <span class="reel-text" aria-hidden="true">
          <b>{{ tb.name }}</b>
          <small>{{ roleLabel(tb) }} · {{ t(`home.status.${tb.status}`) }}</small>
        </span>
        <span class="glare" aria-hidden="true" />
      </button>
      <button type="button" class="reel-new" @click="$emit('new-campaign')">
        <q-icon name="mdi-plus" size="28px" />
        <span>{{ t('home.stage.newCampaign') }}</span>
      </button>
    </div>
    <div class="scroll-cue" aria-hidden="true">{{ t('home.stage.scroll') }}<i /></div>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import AmbianceScene from 'src/components/ambiance/AmbianceScene.vue';
import type { AmbianceKey } from 'src/ambiances/catalog';
import { mediaUrl } from 'src/utils/mediaUrl';
import { useReducedMotion } from 'src/composables/ui/useReducedMotion';
import { useTilt } from 'src/composables/ui/useTilt';
import { relativeTime, type HomeTable } from './homeModel';

export interface PartyMember {
  id: string;
  name: string;
  initial: string;
  color: string;
  portraitUrl: string | null;
  playedBy: string;
  mine: boolean;
}

const props = defineProps<{
  /** Table on the stage (null = no table yet). */
  table: HomeTable | null;
  /** Tables of the reel. */
  reel: HomeTable[];
  /** The stage shows the most recent table. */
  isFirst: boolean;
  party: PartyMember[];
  /** The user owns a world (a campaign can be created). */
  hasWorld: boolean;
}>();

const emit = defineEmits<{
  select: [id: string];
  play: [id: string];
  world: [id: string];
  settings: [id: string];
  'new-campaign': [];
  'new-world': [];
}>();

const { t, locale } = useI18n();
const { reduced } = useReducedMotion();
const titleId = `stage-title-${Math.random().toString(36).slice(2, 8)}`;

const stageEl = ref<HTMLElement | null>(null);
const lanternEl = ref<HTMLElement | null>(null);
useTilt(stageEl);

// --- Title, letter by letter; words stay unbreakable.
const titleWords = computed(() => {
  let i = 0;
  return (props.table?.name ?? '').split(/\s+/).filter(Boolean).map((w) => [...w].map((ch) => ({ ch, i: i++ })));
});

const when = computed(() => (props.table?.updatedAt ? relativeTime(props.table.updatedAt, locale.value) : ''));

const ctaLabel = computed(() => {
  const tb = props.table;
  if (!tb) return '';
  if (tb.role === 'gm') {
    if (tb.status === 'prep') return t('home.stage.prepare');
    return tb.status === 'ended' ? t('home.stage.open') : t('home.stage.resume');
  }
  return tb.status === 'active' ? t('home.stage.join') : t('home.stage.open');
});

function roleLabel(tb: HomeTable): string {
  return tb.role === 'gm' ? t('home.stage.gm') : t('home.stage.player');
}

// --- Scenery layers. The newest is last; older ones leave once it has opened.
interface Layer { uid: number; ambiance: AmbianceKey; coverUrl: string | null }
let nextUid = 0;
const DEFAULT_AMBIANCE: AmbianceKey = 'sanctuaire';
const layerOf = (tb: HomeTable | null): Layer => ({
  uid: nextUid++,
  ambiance: tb?.ambiance ?? DEFAULT_AMBIANCE,
  coverUrl: tb?.coverId ? mediaUrl(tb.coverId) : null,
});
const layers = ref<Layer[]>([layerOf(props.table)]);
const slots = new Map<number, HTMLElement>();
function setSlot(uid: number, el: unknown) {
  if (el instanceof HTMLElement) slots.set(uid, el);
  else slots.delete(uid);
}

/** Where the last click on the reel was (the circle opens from there). */
let origin: { x: number; y: number } | null = null;

function pick(tb: HomeTable, e: MouseEvent) {
  const target = e.currentTarget as HTMLElement;
  const r = target.getBoundingClientRect();
  // Keyboard "click": no pointer position, start from the thumbnail's centre.
  origin = e.detail > 0 ? { x: e.clientX, y: e.clientY } : { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  if (tb.id !== props.table?.id) emit('select', tb.id);
}

watch(() => [props.table?.id, props.table?.ambiance, props.table?.coverId], async ([id], [oldId]) => {
  const from = origin;
  origin = null;
  const layer = layerOf(props.table);
  const last = layers.value[layers.value.length - 1];
  // Same table, new look (its ambiance changed in its settings): swap without the circle.
  if (id === oldId || reduced.value || !stageEl.value || !last) {
    layers.value = [layer];
    return;
  }
  layers.value = [...layers.value, layer];
  await nextTick();
  const el = slots.get(layer.uid);
  const old = slots.get(last.uid);
  const r = stageEl.value.getBoundingClientRect();
  const cx = from ? from.x - r.left : r.width / 2, cy = from ? from.y - r.top : r.height / 2;
  const radius = Math.hypot(Math.max(cx, r.width - cx), Math.max(cy, r.height - cy));
  old?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }], { duration: 1100, easing: 'ease-in', fill: 'forwards' });
  const done = () => { layers.value = layers.value.filter((l) => l.uid >= layer.uid); };
  if (!el) { done(); return; }
  el.animate(
    [{ clipPath: `circle(0px at ${cx}px ${cy}px)` }, { clipPath: `circle(${radius}px at ${cx}px ${cy}px)` }],
    { duration: 1100, easing: 'cubic-bezier(.7,0,.2,1)' },
  ).finished.then(done, done);
});

// --- Lantern: a soft light that follows the pointer over the stage.
function moveLantern(e: PointerEvent) {
  if (reduced.value || !stageEl.value || !lanternEl.value) return;
  const r = stageEl.value.getBoundingClientRect();
  lanternEl.value.style.transform = `translate3d(${e.clientX - r.left - 280}px, ${e.clientY - r.top - 280}px, 0)`;
}

// --- Arrival after the entry screen: the scene comes forward out of the dark.
const hostEl = ref<HTMLElement | null>(null);
const dimEl = ref<HTMLElement | null>(null);
function approach() {
  if (reduced.value) return;
  const timing = { duration: 1800, easing: 'cubic-bezier(.2,.8,.2,1)' };
  const host = hostEl.value;
  if (host) {
    // A layer of its own for the time of the move only (scaled, not redrawn).
    host.style.willChange = 'transform';
    const done = () => { host.style.willChange = ''; };
    host.animate([{ transform: 'scale(1.18)' }, { transform: 'scale(1)' }], timing).finished.then(done, done);
  }
  dimEl.value?.animate([{ opacity: 0.75 }, { opacity: 0 }], timing);
}

defineExpose({ el: stageEl, approach });
</script>

<style scoped>
.stage {
  position: relative;
  height: max(100vh, 720px);
  overflow: hidden;
  isolation: isolate;
  background: #000;
}
.scene-host, .scene-slot { position: absolute; inset: 0; }
.scene-slot { will-change: transform; }
.lantern {
  position: absolute; left: 0; top: 0; z-index: 1;
  width: 560px; height: 560px;
  pointer-events: none; opacity: 0; transition: opacity 0.4s;
  will-change: transform;
  background: radial-gradient(circle, rgba(253, 200, 0, 0.14), transparent 65%);
}
.stage:hover .lantern { opacity: 1; }
.dim { position: absolute; inset: 0; z-index: 1; background: #000; opacity: 0; pointer-events: none; will-change: opacity; }
.veil {
  position: absolute; inset: 0; z-index: 2; pointer-events: none;
  background:
    linear-gradient(90deg, rgba(4, 8, 15, 0.95) 0%, rgba(4, 8, 15, 0.72) 32%, rgba(4, 8, 15, 0.05) 62%, rgba(4, 8, 15, 0) 100%),
    linear-gradient(0deg, var(--night-0) 0%, rgba(4, 8, 15, 0.6) 18%, rgba(4, 8, 15, 0) 42%),
    radial-gradient(ellipse at 50% 50%, transparent 55%, rgba(0, 0, 0, 0.45) 100%);
}
/* Film grain: still, on the stage only (an animated full-screen layer costs too much). */
.grain {
  position: absolute; inset: 0; z-index: 3; pointer-events: none; opacity: 0.06;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
}

/* --- Text and party --- */
.stage-body {
  position: absolute; z-index: 5;
  left: 48px; right: 48px; top: 136px; bottom: 210px;
  display: grid; grid-template-columns: minmax(0, 680px) 1fr; gap: 48px; align-items: center;
}
.kicker {
  display: flex; align-items: center; gap: 16px; flex-wrap: wrap;
  font-size: 0.75rem; letter-spacing: 0.14em; text-transform: uppercase; color: var(--ink-muted);
}
.stage-title {
  font-family: var(--font-display); font-weight: 400;
  font-size: clamp(2.6rem, 5vw, 4.5rem); line-height: 1.05;
  margin: 16px 0 8px; color: var(--ink);
  text-shadow: 0 4px 32px rgba(0, 0, 0, 0.6);
}
.stage-title .w { display: inline-block; white-space: nowrap; }
/* Letters rise one by one (opacity + position only: no animated blur). */
.stage-title .l {
  display: inline-block; opacity: 0; transform: translateY(28px);
  animation: stage-letter 0.8s var(--ease-out) both;
  animation-delay: calc(var(--i) * 28ms);
}
@keyframes stage-letter { to { opacity: 1; transform: none; } }
.stage-title--plain { animation: stage-up 0.8s var(--ease-out) both; }
.flourish { display: block; width: 280px; height: 18px; margin-bottom: 16px; color: var(--gold); }
.flourish path { stroke-dasharray: 320; stroke-dashoffset: 320; animation: stage-draw 1.4s 0.4s var(--ease-out) forwards; }
@keyframes stage-draw { to { stroke-dashoffset: 0; } }
.stage-meta { display: flex; flex-wrap: wrap; gap: 8px 24px; color: var(--ink-muted); margin-bottom: 16px; }
.stage-meta span { display: inline-flex; align-items: center; gap: 6px; }
.stage-meta .q-icon { color: var(--gold); }
.stage-pitch {
  font-family: var(--font-display); font-size: 1.25rem; line-height: 1.5; color: #DCE3F2;
  margin: 0 0 32px; max-width: 50ch;
  /* New Rocker: never more than two lines. */
  display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}
.stage-hint { margin: -16px 0 32px; color: var(--ink-muted); }
.swap-in { animation: stage-up 0.7s var(--ease-out) both; }
.stage-actions { display: flex; flex-wrap: wrap; gap: 16px; align-items: center; animation-delay: 0.15s; }
.cta { min-height: 60px; padding: 0 16px; font-size: 1.15rem; }
.ghost { min-height: 44px; color: var(--ink); background: rgba(4, 8, 15, 0.6); }
.ghost--icon { width: 44px; min-width: 44px; }
@keyframes stage-up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }

.party {
  justify-self: end; width: 300px;
  background: rgba(10, 22, 48, 0.88); border: 1px solid var(--line); border-radius: 8px;
  padding: 16px 16px 8px; box-shadow: 0 24px 64px rgba(0, 0, 0, 0.45);
}
.party h2 {
  font-size: 1.25rem; margin: 0 0 8px; color: var(--ink);
  display: flex; justify-content: space-between; align-items: baseline; line-height: 1.3;
}
.party h2 small { font-family: var(--font-mono); font-size: 0.75rem; color: var(--ink-muted); }
.party ul { list-style: none; margin: 0; padding: 0; }
.party li {
  display: flex; align-items: center; gap: 16px; padding: 8px 0; border-top: 1px solid var(--line-soft);
  animation: stage-up 0.6s var(--ease-out) both; animation-delay: calc(var(--i) * 80ms + 0.2s);
}
.party li:first-child { border-top: 0; }
.portrait {
  width: 44px; height: 44px; border-radius: 50%; flex: none; overflow: hidden;
  display: grid; place-items: center;
  font-family: var(--font-display); font-size: 1.25rem; color: #111827;
  border: 2px solid var(--gold-line); box-shadow: 0 0 16px rgba(253, 200, 0, 0.25);
}
.portrait img { width: 100%; height: 100%; object-fit: cover; display: block; }
.who { display: flex; flex-direction: column; line-height: 1.3; min-width: 0; }
.who b { font-family: var(--font-display); font-weight: 400; font-size: 1rem; color: var(--ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.who span { font-size: 0.75rem; color: var(--ink-muted); }

/* --- Reel --- */
.reel {
  position: absolute; z-index: 6; left: 48px; right: 160px; bottom: 20px;
  display: flex; align-items: flex-end; gap: 16px;
  /* Scrolls sideways when there are many tables; the padding keeps room for the
     raised, tilted active thumbnail and its halo (a scroll box clips both ways). */
  overflow-x: auto; overflow-y: hidden; padding: 16px 8px 12px; scrollbar-width: none;
}
.reel::-webkit-scrollbar { display: none; }
.reel-label {
  font-size: 0.75rem; letter-spacing: 0.14em; text-transform: uppercase; color: var(--ink-muted);
  writing-mode: vertical-rl; transform: rotate(180deg); padding-bottom: 4px; flex: none;
}
.reel-item {
  position: relative; width: 224px; height: 128px; flex: none; padding: 0; border: 0; border-radius: 8px;
  background: none; color: var(--ink); text-align: left; cursor: pointer;
  transform-style: preserve-3d; transition: transform 0.25s var(--ease-out);
}
.reel-item .frame {
  position: absolute; inset: 0; border-radius: 8px; overflow: hidden;
  border: 2px solid rgba(255, 255, 255, 0.14); background: #000;
}
.reel-item .frame::after { content: ''; position: absolute; inset: 0; background: linear-gradient(0deg, rgba(4, 8, 15, 0.95), rgba(4, 8, 15, 0) 70%); }
.reel-item .glare {
  position: absolute; inset: 0; border-radius: 8px; pointer-events: none; opacity: 0; transition: opacity 0.2s;
  background: radial-gradient(circle at var(--gx, 50%) var(--gy, 50%), rgba(255, 255, 255, 0.16), transparent 55%);
}
.reel-item:hover .glare { opacity: 1; }
.reel-text { position: absolute; z-index: 1; left: 8px; right: 8px; bottom: 8px; transform: translateZ(24px); }
.reel-item b { display: block; font-family: var(--font-display); font-weight: 400; font-size: 1rem; line-height: 1.2; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.reel-item small { font-size: 0.75rem; color: var(--ink-muted); }
.reel-item[aria-pressed='true'] { transform: translateY(-10px); }
.reel-item[aria-pressed='true']::before {
  content: ''; position: absolute; inset: -3px; border-radius: 10px; z-index: -1;
  background: linear-gradient(135deg, var(--gold), var(--gold-line) 50%, var(--gold));
  box-shadow: 0 0 20px rgba(253, 200, 0, 0.55);
  animation: reel-halo 2.4s ease-in-out infinite; will-change: opacity;
}
@keyframes reel-halo { 0%, 100% { opacity: 0.65; } 50% { opacity: 1; } }
.reel-new {
  width: 128px; height: 128px; flex: none; border-radius: 8px;
  border: 2px dashed var(--gold-line); background: rgba(4, 8, 15, 0.75);
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px;
  color: var(--gold); font-family: var(--font-display); font-size: 0.875rem; line-height: 1.2;
  padding: 8px; cursor: pointer; transition: background 0.15s, transform 0.2s;
}
.reel-new:hover { background: rgba(253, 200, 0, 0.1); transform: translateY(-4px); }
.scroll-cue {
  position: absolute; z-index: 6; right: 48px; bottom: 32px;
  display: flex; flex-direction: column; align-items: center; gap: 4px;
  font-size: 0.75rem; color: var(--ink-muted); letter-spacing: 0.14em; text-transform: uppercase;
}
.scroll-cue i { width: 2px; height: 40px; background: linear-gradient(var(--gold), transparent); animation: stage-cue 2s ease-in-out infinite; }
@keyframes stage-cue {
  0% { transform: scaleY(0); transform-origin: top; }
  50% { transform: scaleY(1); transform-origin: top; }
  51% { transform-origin: bottom; }
  100% { transform: scaleY(0); transform-origin: bottom; }
}

/* Less motion (system or profile setting): no entrance, no grain, no lantern. */
.stage--still *, .stage--still *::before { animation: none !important; transition: none !important; }
.stage--still .stage-title .l, .stage--still .party li, .stage--still .swap-in { opacity: 1 !important; transform: none !important; }
.stage--still .flourish path { stroke-dashoffset: 0; }
.stage--still .grain, .stage--still .lantern { display: none; }
@media (max-width: 1200px) {
  .stage-body { grid-template-columns: 1fr; }
  .party, .scroll-cue { display: none; }
  .reel { right: 0; }
}
/* Small screens: the text may be taller than the screen, so the stage grows with it
   (text and reel in the flow, the scenery behind). */
@media (max-width: 760px) {
  .stage { height: auto; min-height: max(calc(100svh - 64px), 600px); display: flex; flex-direction: column; justify-content: flex-end; padding-top: 96px; }
  .stage-body { position: relative; z-index: 5; inset: auto; padding: 0 16px; display: block; }
  .stage-pitch { font-size: 1rem; margin-bottom: 24px; }
  .stage-actions { gap: 12px; }
  .reel { position: relative; z-index: 6; inset: auto; margin-top: 24px; padding: 16px 16px 16px; }
  .reel-label { display: none; }
  .reel-item { width: 180px; height: 112px; }
  .reel-new { width: 112px; height: 112px; }
}
</style>
