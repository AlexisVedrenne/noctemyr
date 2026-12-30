<template>
  <!-- Roofs, for the GM in "prepare": dashed outlines; the Roof tool adds handles and drafts -->
  <svg class="roof-svg" aria-hidden="true">
    <g :transform="`translate(${pan.x} ${pan.y}) scale(${scale})`">
      <polygon
        v-for="r in shown"
        :key="r.id"
        :points="pts(r.points)"
        class="roof"
        :class="{ 'roof--on': r.id === selectedId, 'roof--tool': active }"
        :stroke-width="1.6 / scale"
        :stroke-dasharray="r.id === selectedId ? undefined : `${7 / scale} ${5 / scale}`"
      />
      <template v-if="selected">
        <circle v-for="(p, i) in selected.points" :key="i" :cx="p.x" :cy="p.y" :r="6 / scale" class="roof-handle" :stroke-width="2 / scale" />
      </template>
      <rect
        v-if="rectBox"
        :x="rectBox.x" :y="rectBox.y" :width="rectBox.w" :height="rectBox.h"
        class="roof roof--draft" :stroke-width="1.6 / scale"
      />
      <template v-if="draft.length">
        <polyline :points="pts(hover ? [...draft, hover] : draft)" class="roof-draft-line" :stroke-width="1.8 / scale" />
        <circle v-for="(p, i) in draft" :key="`d${i}`" :cx="p.x" :cy="p.y" :r="(i === 0 ? 7 : 4) / scale" class="roof-handle" :class="{ 'roof-handle--first': i === 0 }" :stroke-width="2 / scale" />
      </template>
      <circle v-for="(p, i) in openEnds" :key="`o${i}`" :cx="p.x" :cy="p.y" :r="9 / scale" class="roof-open-end" :stroke-width="2.5 / scale" />
      <circle v-if="!draft.length && active && hover && !rectBox" :cx="hover.x" :cy="hover.y" :r="4 / scale" class="roof-cursor" />
    </g>
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { RoofDto, RoofPoint } from 'src/interfaces/api/map/roofDto';

const props = defineProps<{
  roofs: RoofDto[];
  active: boolean;
  selectedId: string | null;
  dragPoints: { roofId: string; points: RoofPoint[] } | null;
  draft: RoofPoint[];
  /** Wall ends that leave a room open. */
  openEnds: RoofPoint[];
  hover: RoofPoint | null;
  rect: { a: RoofPoint; b: RoofPoint } | null;
  pan: { x: number; y: number };
  scale: number;
}>();

/** Roofs with the one being dragged at its live position. */
const shown = computed(() => props.roofs.map((r) => (props.dragPoints?.roofId === r.id ? { ...r, points: props.dragPoints.points } : r)));
const selected = computed(() => (props.active ? shown.value.find((r) => r.id === props.selectedId) ?? null : null));
const rectBox = computed(() => {
  const r = props.rect;
  if (!r) return null;
  return { x: Math.min(r.a.x, r.b.x), y: Math.min(r.a.y, r.b.y), w: Math.abs(r.b.x - r.a.x), h: Math.abs(r.b.y - r.a.y) };
});
const pts = (list: RoofPoint[]) => list.map((p) => `${p.x},${p.y}`).join(' ');
</script>

<style scoped>
.roof-svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 39; overflow: visible; }
.roof { fill: rgba(253, 200, 0, 0.05); stroke: rgba(253, 200, 0, 0.65); }
.roof--tool { fill: rgba(253, 200, 0, 0.09); }
.roof--on { fill: rgba(253, 200, 0, 0.16); stroke: #FDC800; }
.roof--draft { fill: rgba(253, 200, 0, 0.12); stroke: #FDC800; stroke-dasharray: none; }
.roof-draft-line { fill: none; stroke: #FDC800; }
.roof-handle { fill: #0A1630; stroke: #FDC800; }
.roof-handle--first { fill: #FDC800; }
.roof-open-end { fill: rgba(255, 107, 87, 0.25); stroke: #FF6B57; animation: roof-open-end 1s ease-in-out infinite alternate; }
@keyframes roof-open-end { to { opacity: 0.45; } }
@media (prefers-reduced-motion: reduce) { .roof-open-end { animation: none; } }
.roof-cursor { fill: #FDC800; opacity: 0.8; }
</style>
