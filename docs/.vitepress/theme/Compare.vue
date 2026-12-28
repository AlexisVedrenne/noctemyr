<script setup lang="ts">
import { computed, ref } from 'vue'
import { useData, withBase } from 'vitepress'

/** The same moment seen by two people: a bar to drag (or the arrow keys) uncovers one screenshot or the other. */
const props = defineProps<{ left: string; right: string; leftLabel: string; rightLabel: string; label: string; caption: string }>()
const { lang } = useData()
const src = (name: string) => withBase(`/shots/${lang.value === 'fr' ? 'fr' : 'en'}/${name}.webp`)
const leftSrc = computed(() => src(props.left)), rightSrc = computed(() => src(props.right))
const at = ref(50)
</script>

<template>
  <figure class="compare" :style="{ '--at': `${at}%` }">
    <div class="view">
      <img :src="rightSrc" :alt="rightLabel" width="960" height="640" loading="lazy">
      <img class="over" :src="leftSrc" :alt="leftLabel" width="960" height="640" loading="lazy">
      <span class="tag" :class="{ off: at < 18 }">{{ leftLabel }}</span>
      <span class="tag tag--right" :class="{ off: at > 82 }">{{ rightLabel }}</span>
      <input v-model.number="at" type="range" min="0" max="100" :aria-label="label">
      <span class="bar" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5" /></svg></span>
    </div>
    <figcaption>{{ caption }}</figcaption>
  </figure>
</template>

<style scoped>
.compare { margin: 24px 0; }
.view { position: relative; overflow: hidden; border: 1px solid var(--vp-c-divider); border-radius: 12px; background: #04080f; }
.view img { display: block; width: 100%; height: auto; }
.view .over { position: absolute; inset: 0; clip-path: inset(0 calc(100% - var(--at)) 0 0); }
.tag { position: absolute; top: 12px; left: 12px; padding: 4px 12px; border-radius: 6px; background: #04080f; color: #f3f5fa; font-size: 14px; font-weight: 600; line-height: 20px; transition: opacity 0.15s; }
.tag--right { right: 12px; left: auto; }
.off { opacity: 0; }
/* The whole picture is the handle; a vertical swipe still scrolls the page. */
input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: ew-resize; touch-action: pan-y; }
.bar { position: absolute; top: 0; bottom: 0; left: var(--at); width: 3px; margin-left: -1.5px; background: #fdc800; pointer-events: none; }
.bar svg { position: absolute; top: 50%; left: 50%; width: 44px; height: 44px; margin: -22px; padding: 9px; border-radius: 50%; background: #fdc800; fill: none; stroke: #111827; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
input:focus-visible + .bar svg { outline: 3px solid #fff; outline-offset: 2px; }
figcaption { margin-top: 8px; color: var(--vp-c-text-2); font-size: 14px; line-height: 1.5; }
@media (prefers-reduced-motion: reduce) { .tag { transition: none; } }
</style>
