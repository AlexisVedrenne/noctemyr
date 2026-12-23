<script setup lang="ts">
import { computed, ref } from 'vue'
import { useData, withBase } from 'vitepress'

/** A screenshot in the language of the page (docs/public/shots/<lang>/<name>.webp), enlarged on click. */
const props = defineProps<{ name: string; alt: string; width?: string }>()
const { lang } = useData()
const src = computed(() => withBase(`/shots/${lang.value === 'fr' ? 'fr' : 'en'}/${props.name}.webp`))
const dialog = ref<HTMLDialogElement | null>(null)
const enlarge = computed(() => (lang.value === 'fr' ? 'Agrandir : ' : 'Enlarge: ') + props.alt)
</script>

<template>
  <figure class="shot">
    <button type="button" class="shot-open" :aria-label="enlarge" :style="{ maxWidth: width }" @click="dialog?.showModal()">
      <img :src="src" :alt="alt" loading="lazy" />
    </button>
    <figcaption>{{ alt }}</figcaption>
    <dialog ref="dialog" class="shot-full" @click="dialog?.close()"><img :src="src" :alt="alt" loading="lazy" /></dialog>
  </figure>
</template>

<style scoped>
.shot { margin: 24px 0; }
.shot-open { display: block; width: 100%; padding: 0; border: 1px solid var(--vp-c-divider); border-radius: 8px; overflow: hidden; background: #04080f; cursor: zoom-in; }
.shot-open:hover { border-color: var(--vp-c-brand-1); }
.shot-open:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 2px; }
.shot-open img { display: block; width: 100%; height: auto; }
figcaption { margin-top: 8px; font-size: 14px; line-height: 1.5; color: var(--vp-c-text-2); }
.shot-full { margin: auto; padding: 0; max-width: 96vw; max-height: 96vh; border: 1px solid #b38d00; border-radius: 8px; background: #04080f; cursor: zoom-out; }
.shot-full::backdrop { background: rgba(4, 8, 15, 0.88); }
.shot-full img { display: block; max-width: 96vw; max-height: 95vh; }
</style>
