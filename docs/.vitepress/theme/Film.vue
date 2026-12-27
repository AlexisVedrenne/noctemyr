<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useData, withBase } from 'vitepress'

/** The presentation film (docs/demo/video.mjs), silent. Starts by itself unless the visitor asked for less motion. */
defineProps<{ label: string }>()
const { lang } = useData()
const file = `/film/noctemyr-${lang.value === 'fr' ? 'fr' : 'en'}`
const video = ref<HTMLVideoElement | null>(null)

onMounted(() => {
  if (!video.value || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  new IntersectionObserver(([entry], watcher) => {
    if (!entry?.isIntersecting) return
    watcher.disconnect()
    // Refused by some browsers: the play button is there.
    video.value?.play().catch(() => undefined)
  }, { threshold: 0.4 }).observe(video.value)
})
</script>

<template>
  <video ref="video" class="film" :src="withBase(`${file}.mp4`)" :poster="withBase(`${file}.webp`)" :aria-label="label" width="1280" height="720" muted loop playsinline controls preload="none" />
</template>

<style scoped>
.film { display: block; width: 100%; height: auto; margin: 24px 0; border: 1px solid var(--vp-c-brand-1); border-radius: 12px; background: #04080F; }
</style>
