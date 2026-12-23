<template>
  <div class="live-cursors" aria-hidden="true">
    <div
      v-for="c in cursors"
      :key="c.userId"
      :ref="(el) => bind(c.userId, el as HTMLElement | null)"
      class="lc-cursor"
      :data-user="c.userId"
      :style="{ '--c': c.color, '--ink': inkOn(c.color) }"
    >
      <span class="lc-dot" />
      <span class="lc-name">{{ c.name }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue';
import type { RemoteCursor } from 'src/composables/map/useLiveCursors';
import { useReducedMotion } from 'src/composables/ui/useReducedMotion';
import { inkOn } from 'src/utils/playerColor';

const props = defineProps<{
  cursors: RemoteCursor[];
  pan: { x: number; y: number };
  scale: number;
}>();

/** A cursor that has not moved for this long fades out (it comes back on its next move). */
const IDLE_MS = 5000;
/**
 * Smoothing time constant: the drawn cursor covers ~63 % of the gap to the last received point in
 * this time. Positions arrive every 50 ms; ~70 ms glides between them without visible lag (spring-like
 * exponential smoothing, frame-rate independent).
 */
const TAU_MS = 70;

const { reduced } = useReducedMotion();

interface Drawn { el: HTMLElement | null; x: number; y: number; placed: boolean; idle: boolean }
const drawn = new Map<string, Drawn>();

function bind(userId: string, el: HTMLElement | null) {
  const d = drawn.get(userId);
  if (d) d.el = el;
  else if (el) drawn.set(userId, { el, x: 0, y: 0, placed: false, idle: false });
  start();
}

let raf = 0;
let last = 0;

function frame(now: number) {
  raf = 0;
  const dt = last ? Math.min(100, now - last) : 16;
  last = now;
  const k = reduced.value ? 1 : 1 - Math.exp(-dt / TAU_MS);
  let moving = false;
  const live = new Set<string>();
  for (const c of props.cursors) {
    live.add(c.userId);
    const d = drawn.get(c.userId);
    if (!d?.el) continue;
    if (!d.placed) { d.x = c.x; d.y = c.y; d.placed = true; }
    else { d.x += (c.x - d.x) * k; d.y += (c.y - d.y) * k; }
    if (Math.abs(c.x - d.x) > 0.05 || Math.abs(c.y - d.y) > 0.05) moving = true;
    const sx = props.pan.x + d.x * props.scale;
    const sy = props.pan.y + d.y * props.scale;
    d.el.style.transform = `translate3d(${sx}px, ${sy}px, 0)`;
    const idle = now - c.movedAt > IDLE_MS;
    if (idle !== d.idle) { d.idle = idle; d.el.classList.toggle('lc-cursor--idle', idle); }
    if (!idle) moving = true; // keep ticking to catch the idle moment
  }
  for (const id of [...drawn.keys()]) if (!live.has(id)) drawn.delete(id);
  if (moving) raf = requestAnimationFrame(frame);
  else last = 0;
}

function start() {
  if (!raf) raf = requestAnimationFrame(frame);
}

// New positions, or the map moved / zoomed: draw again.
watch(() => props.cursors.map((c) => c.movedAt + c.x + c.y), start);
watch(() => [props.pan.x, props.pan.y, props.scale], start);

onBeforeUnmount(() => { if (raf) cancelAnimationFrame(raf); });
</script>

<style scoped lang="scss">
.live-cursors {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 610; /* above pings, below the HUD (1050) */
  overflow: hidden;
}
/* Discreet on purpose (user's choice): a small dot and its name, half transparent. */
.lc-cursor {
  position: absolute;
  left: 0;
  top: 0;
  opacity: 0.6;
  will-change: transform;
  transition: opacity 0.6s ease;
}
.lc-cursor--idle { opacity: 0; }
.lc-dot {
  position: absolute;
  left: -5px;
  top: -5px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--c);
  box-shadow: 0 0 0 1.5px rgba(10, 12, 20, 0.7), 0 1px 3px rgba(0, 0, 0, 0.5);
}
.lc-name {
  position: absolute;
  left: 9px;
  top: 7px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--c);
  color: var(--ink);
  font-size: 0.65rem;
  font-weight: 700;
  line-height: 1.45;
  white-space: nowrap;
  box-shadow: 0 0 0 1px rgba(10, 12, 20, 0.55), 0 2px 6px rgba(0, 0, 0, 0.45);
}
</style>
