<template>
  <!-- Ephemeral overlays: ruler + remote rulers + drawings -->
  <svg
    v-if="(rulerMode && rulerSvgData) || remoteRulerSvgData.length > 0 || currentStrokeSvgPoints || strokesSvgData.length > 0"
    class="ruler-svg"
    style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:40;overflow:visible"
  >
    <!-- Local ruler -->
    <template v-if="rulerMode && rulerSvgData">
      <line
        :x1="rulerSvgData.sx1" :y1="rulerSvgData.sy1"
        :x2="rulerSvgData.sx2" :y2="rulerSvgData.sy2"
        :stroke="rulerColor" stroke-width="3" stroke-linecap="round" opacity="0.9"
      />
      <circle :cx="rulerSvgData.sx1" :cy="rulerSvgData.sy1" r="7" :fill="rulerColor" />
      <circle
        v-for="(dot, i) in rulerSvgData.stepDots" :key="i"
        :cx="dot.x" :cy="dot.y" r="4" :fill="rulerColor" opacity="0.9"
      />
      <circle :cx="rulerSvgData.sx2" :cy="rulerSvgData.sy2" r="7" :fill="rulerColor" />
      <text
        :x="rulerSvgData.midX" :y="rulerSvgData.midY - 10"
        text-anchor="middle"
        font-family="Inter, sans-serif" font-size="14" font-weight="700"
        :fill="rulerColor"
        paint-order="stroke" stroke="#080814" stroke-width="3" stroke-linejoin="round"
      >{{ distanceLabel(rulerSvgData.cells) }}</text>
    </template>

    <!-- Remote rulers -->
    <template v-for="r in remoteRulerSvgData" :key="r.senderId">
      <line
        :x1="r.sx1" :y1="r.sy1" :x2="r.sx2" :y2="r.sy2"
        :stroke="r.senderColor" stroke-width="3" stroke-linecap="round"
        stroke-dasharray="8 5" opacity="0.75"
      />
      <circle :cx="r.sx1" :cy="r.sy1" r="7" :fill="r.senderColor" opacity="0.75" />
      <circle
        v-for="(dot, i) in r.stepDots" :key="i"
        :cx="dot.x" :cy="dot.y" r="4" :fill="r.senderColor" opacity="0.75"
      />
      <circle :cx="r.sx2" :cy="r.sy2" r="7" :fill="r.senderColor" opacity="0.75" />
      <text
        :x="r.midX" :y="r.midY - 10"
        text-anchor="middle"
        font-family="Inter, sans-serif" font-size="14" font-weight="700"
        :fill="r.senderColor"
        paint-order="stroke" stroke="#080814" stroke-width="3" stroke-linejoin="round"
      >{{ distanceLabel(r.cells) }}</text>
      <text
        :x="r.midX" :y="r.midY - 28"
        text-anchor="middle"
        font-family="Inter, sans-serif" font-size="11" font-weight="600"
        :fill="r.senderColor"
        paint-order="stroke" stroke="#080814" stroke-width="2" stroke-linejoin="round"
      >{{ r.senderName }}</text>
    </template>

    <!-- Current drawing stroke (local, in progress) -->
    <polyline
      v-if="currentStrokeSvgPoints"
      :points="currentStrokeSvgPoints"
      :stroke="rulerColor"
      stroke-width="3" stroke-linecap="round" stroke-linejoin="round"
      fill="none" opacity="0.9"
    />

    <!-- Completed strokes (local + remote, fade out over 30s) -->
    <polyline
      v-for="s in strokesSvgData"
      :key="s.id"
      :points="s.points"
      :stroke="s.color"
      stroke-width="3" stroke-linecap="round" stroke-linejoin="round"
      fill="none"
      class="drawing-stroke"
    />
  </svg>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { RemoteRulerSvgData } from 'src/composables/map/useSharedRuler';

export type LocalRulerSvgData = Omit<RemoteRulerSvgData, 'senderId' | 'senderName' | 'senderColor'>;

defineProps<{
  rulerMode: boolean;
  rulerSvgData: LocalRulerSvgData | null;
  rulerColor: string;
  remoteRulerSvgData: RemoteRulerSvgData[];
  currentStrokeSvgPoints: string | null;
  strokesSvgData: { id: string; color: string; points: string }[];
}>();

const { t, locale } = useI18n();

/** "5 cases", "4,5 cases", "1 case" in the page language (one decimal at most). */
function distanceLabel(cells: number): string {
  const rounded = Math.round(cells * 10) / 10;
  const n = new Intl.NumberFormat(locale.value, { maximumFractionDigits: 1 }).format(rounded);
  const one = locale.value === 'fr' ? rounded < 2 : rounded === 1;
  return t(one ? 'game.ruler.cellsOne' : 'game.ruler.cellsMany', { n });
}
</script>

<style scoped lang="scss">
.drawing-stroke {
  animation: drawing-fade 5s ease-in forwards;
}
@keyframes drawing-fade {
  0%, 60% { opacity: 0.85; }
  100%     { opacity: 0; }
}
</style>
