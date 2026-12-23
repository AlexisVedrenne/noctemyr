<template>
  <div class="map-pings" :class="{ 'map-pings--still': reduced }" aria-hidden="true">
    <!-- Hold gauge: fills under the cursor until the ping goes off -->
    <div
      v-if="charge"
      class="mp-gauge"
      :class="`mp-gauge--${charge.kind}`"
      :style="{ transform: `translate3d(${charge.x}px, ${charge.y}px, 0)`, '--c': charge.color, '--hold': holdMs + 'ms' }"
    >
      <svg class="mp-gauge-svg" viewBox="0 0 36 36" width="36" height="36">
        <circle class="mp-gauge-track" cx="18" cy="18" r="15" />
        <circle class="mp-gauge-fill" cx="18" cy="18" r="15" />
      </svg>
    </div>

    <template v-for="p in placed" :key="p.id">
      <div
        v-if="p.onScreen"
        class="mp-ping"
        :class="`mp-ping--${p.kind}`"
        :data-kind="p.kind"
        :style="{ transform: `translate3d(${p.sx}px, ${p.sy}px, 0)`, '--c': p.color }"
      >
        <span class="mp-ring" /><span class="mp-ring" /><span class="mp-ring" />
        <svg v-if="p.kind === 'alert'" class="mp-alert" viewBox="0 0 40 36" width="34" height="31">
          <path d="M20 2 L38 34 H2 Z" />
          <rect x="18.2" y="12" width="3.6" height="12" rx="1.2" />
          <circle cx="20" cy="28.6" r="2.1" />
        </svg>
        <span v-else class="mp-dot" />
        <svg v-if="p.kind === 'focus'" class="mp-chevron" viewBox="0 0 24 16" width="26" height="17">
          <path d="M2 2 L12 13 L22 2" />
        </svg>
        <span class="mp-label">{{ p.senderName }}</span>
      </div>
    </template>
  </div>

  <!-- Off screen: an arrow on the edge, towards the ping; a click brings it into view.
       Own layer above the bottom row of the HUD, below the side rail. -->
  <div class="map-pings-edge" :class="{ 'map-pings--still': reduced }">
    <template v-for="p in placed" :key="p.id">
      <div
        v-if="!p.onScreen"
        class="mp-arrow-pos"
        :style="{ transform: `translate3d(${p.ax}px, ${p.ay}px, 0)`, '--c': p.kind === 'alert' ? '#ef4444' : p.color }"
      >
        <button
          type="button"
          class="mp-arrow"
          :aria-label="$t('game.ping.goTo', { name: p.senderName })"
          :title="$t('game.ping.goTo', { name: p.senderName })"
          tabindex="-1"
          @pointerdown.stop
          @mousedown.stop
          @click.stop="emit('focus', p.x, p.y)"
        >
          <span class="mp-arrow-disc">
            <q-icon :name="p.kind === 'alert' ? 'mdi-alert' : 'mdi-map-marker'" size="16px" />
          </span>
          <span class="mp-arrow-tip" :style="{ transform: `rotate(${p.angle}rad)` }" />
        </button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { ActivePing, PingCharge } from 'src/composables/map/usePingSystem';
import { useReducedMotion } from 'src/composables/ui/useReducedMotion';

const props = defineProps<{
  pings: ActivePing[];
  charge: PingCharge | null;
  holdMs: number;
  pan: { x: number; y: number };
  scale: number;
  /** Visible part of the map (left of an open side panel), in pixels. */
  viewWidth: number;
  viewHeight: number;
}>();

const emit = defineEmits<{ focus: [x: number, y: number] }>();
const { reduced } = useReducedMotion();

/** Edge margin of the off-screen arrows. */
const EDGE = 34;

const placed = computed(() => props.pings.map((p) => {
  const sx = props.pan.x + p.x * props.scale;
  const sy = props.pan.y + p.y * props.scale;
  const w = props.viewWidth;
  const h = props.viewHeight;
  const onScreen = sx >= 0 && sx <= w && sy >= 0 && sy <= h;
  let ax = 0;
  let ay = 0;
  let angle = 0;
  if (!onScreen) {
    const cx = w / 2;
    const cy = h / 2;
    const dx = sx - cx;
    const dy = sy - cy;
    const t = Math.min(
      dx !== 0 ? Math.max(0, cx - EDGE) / Math.abs(dx) : Infinity,
      dy !== 0 ? Math.max(0, cy - EDGE) / Math.abs(dy) : Infinity,
    );
    ax = cx + dx * t;
    ay = cy + dy * t;
    angle = Math.atan2(dy, dx);
  }
  return { ...p, sx, sy, onScreen, ax, ay, angle };
}));
</script>

<style scoped lang="scss">
.map-pings,
.map-pings-edge {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 600; /* above map buttons (500), below the HUD (1050) */
  overflow: hidden;
}
.map-pings-edge { z-index: 1060; } /* above the bottom row (1050), below the side rail (1100) */

/* ── Gauge ─────────────────────────────────────────────────────────── */
.mp-gauge {
  position: absolute;
  left: -18px;
  top: -18px;
  width: 36px;
  height: 36px;
}
.mp-gauge-svg {
  display: block;
  transform: rotate(-90deg);
  filter: drop-shadow(0 0 3px rgba(0, 0, 0, 0.7));
  /* Hidden for a quick click: only appears once the press lasts. */
  animation: mp-gauge-in 0.12s ease-out 0.1s both;
}
.mp-gauge-track { fill: rgba(10, 12, 20, 0.45); stroke: rgba(10, 12, 20, 0.75); stroke-width: 4; }
.mp-gauge-fill {
  fill: none;
  stroke: var(--c);
  stroke-width: 3.5;
  stroke-linecap: round;
  stroke-dasharray: 94.25;
  stroke-dashoffset: 94.25;
  animation: mp-gauge-fill var(--hold) linear forwards;
}
@keyframes mp-gauge-in { from { opacity: 0; transform: rotate(-90deg) scale(0.6); } }
@keyframes mp-gauge-fill { to { stroke-dashoffset: 0; } }

/* ── Ping ──────────────────────────────────────────────────────────── */
.mp-ping {
  position: absolute;
  left: 0;
  top: 0;
  width: 0;
  height: 0;
  animation: mp-out 0.35s ease-in 1.85s forwards;
}

.mp-ring {
  position: absolute;
  left: -48px;
  top: -48px;
  width: 96px;
  height: 96px;
  border-radius: 50%;
  border: 3px solid var(--c);
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.35), inset 0 0 0 1px rgba(0, 0, 0, 0.35), 0 0 14px var(--c);
  opacity: 0;
  transform: scale(0.12);
  /* Fast attack, then a clean ease: lively, never mushy. */
  animation: mp-ring 0.75s cubic-bezier(0.15, 0.75, 0.35, 1) both;

  &:nth-child(2) { animation-delay: 0.16s; }
  &:nth-child(3) { animation-delay: 0.32s; }
}
@keyframes mp-ring {
  0%   { opacity: 1; transform: scale(0.12); }
  70%  { opacity: 0.55; }
  100% { opacity: 0; transform: scale(1); }
}

.mp-dot {
  position: absolute;
  left: -8px;
  top: -8px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--c);
  border: 2px solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.45), 0 0 16px 3px var(--c);
  animation: mp-pop 0.28s cubic-bezier(0.3, 1.6, 0.5, 1) both;
}
@keyframes mp-pop {
  0%   { transform: scale(0); }
  100% { transform: scale(1); }
}

/* Above the point: a live cursor's name sits below-right of it, the ping's own name must stay readable. */
.mp-label {
  position: absolute;
  left: 0;
  top: -40px;
  transform: translateX(-50%);
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid var(--c);
  background: rgba(10, 12, 20, 0.88);
  color: #f5f1e6;
  font-size: 0.72rem;
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
  animation: mp-label 0.2s ease-out 0.06s both;
}
@keyframes mp-label { from { opacity: 0; transform: translate(-50%, 6px); } }

/* Alert: red rings and a pulsing warning triangle */
.mp-ping--alert {
  .mp-ring { border-color: #ef4444; box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.35), 0 0 16px #ef4444; animation-duration: 0.6s; }
  .mp-ring:nth-child(2) { animation-delay: 0.3s; }
  .mp-ring:nth-child(3) { animation-delay: 0.6s; }
  .mp-label { top: -50px; }
}
.mp-ping--focus .mp-label { top: -82px; }
.mp-alert {
  position: absolute;
  left: -17px;
  top: -20px;
  overflow: visible;
  filter: drop-shadow(0 0 2px rgba(0, 0, 0, 0.8)) drop-shadow(0 0 10px #ef4444);
  animation: mp-pop 0.28s cubic-bezier(0.3, 1.6, 0.5, 1) both, mp-throb 0.3s ease-in-out 0.3s 4 alternate;

  path { fill: #ef4444; stroke: #fff; stroke-width: 2.5; stroke-linejoin: round; }
  rect, circle { fill: #fff; }
}
@keyframes mp-throb { to { transform: scale(1.18); } }

/* Focus (GM): a chevron that bounces above the point */
.mp-chevron {
  position: absolute;
  left: -13px;
  top: -42px;
  overflow: visible;
  filter: drop-shadow(0 0 2px rgba(0, 0, 0, 0.9));
  animation: mp-bounce 0.45s ease-in-out infinite alternate;

  path { fill: none; stroke: var(--c); stroke-width: 4; stroke-linecap: round; stroke-linejoin: round; }
}
@keyframes mp-bounce { from { transform: translateY(-6px); } to { transform: translateY(2px); } }

@keyframes mp-out { to { opacity: 0; } }

/* ── Off-screen arrow ──────────────────────────────────────────────── */
.mp-arrow-pos {
  position: absolute;
  left: 0;
  top: 0;
  width: 0;
  height: 0;
}
.mp-arrow {
  position: absolute;
  left: -17px;
  top: -17px;
  width: 34px;
  height: 34px;
  padding: 0;
  border: 0;
  background: none;
  pointer-events: auto;
  cursor: pointer;
  animation: mp-pop 0.25s cubic-bezier(0.3, 1.6, 0.5, 1) both, mp-out 0.35s ease-in 1.85s forwards;
}
.mp-arrow-disc {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: rgba(10, 12, 20, 0.92);
  border: 2px solid var(--c);
  color: var(--c);
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.5), 0 0 12px var(--c);
}
.mp-arrow-tip {
  position: absolute;
  inset: 0;
  pointer-events: none;

  &::after {
    content: '';
    position: absolute;
    right: -9px;
    top: 50%;
    margin-top: -6px;
    border-left: 9px solid var(--c);
    border-top: 6px solid transparent;
    border-bottom: 6px solid transparent;
  }
}
.mp-arrow:hover .mp-arrow-disc { background: var(--c); color: #111827; }

/* Reduced motion: no ripples nor bounce, the marks appear and fade. */
.map-pings--still {
  .mp-ring { animation: none; opacity: 0.8; transform: scale(0.45); }
  .mp-ring:nth-child(n + 2) { display: none; }
  .mp-dot, .mp-alert, .mp-chevron, .mp-label, .mp-arrow { animation: none; }
  .mp-arrow { animation: mp-out 0.35s ease-in 1.85s forwards; }
}
</style>
