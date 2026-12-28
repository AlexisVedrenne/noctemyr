<script setup lang="ts">
import { computed } from 'vue'
import { useData } from 'vitepress'
import { ICONS } from './roadIcons'

/** One thing to come: an icon and never a picture, so that nobody takes it for something already there. */
const props = defineProps<{ icon: keyof typeof ICONS; kind: 'fix' | 'new' | 'update'; title: string }>()
const { lang } = useData()
const label = computed(() => (lang.value === 'fr'
  ? { fix: 'Correction', new: 'Nouveauté', update: 'Mise à jour' }
  : { fix: 'Fix', new: 'New feature', update: 'Update' })[props.kind])
</script>

<template>
  <article class="road-card">
    <header>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS[icon]" /></svg>
      <span class="kind" :class="`kind--${kind}`">{{ label }}</span>
    </header>
    <h3>{{ title }}</h3>
    <div><slot /></div>
  </article>
</template>

<style scoped>
.road-card { position: relative; overflow: hidden; padding: 24px; border: 1px var(--style) var(--edge); border-radius: 12px; background: var(--vp-c-bg-soft); }
.road-card::before { content: ''; position: absolute; inset: 0; background: radial-gradient(260px circle at var(--x, 50%) var(--y, -400px), rgba(253, 200, 0, 0.16), transparent); pointer-events: none; }
header { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.kind { padding: 2px 10px; border: 1px solid; border-radius: 12px; font-size: 13px; font-weight: 600; line-height: 20px; white-space: nowrap; }
.kind--new { color: var(--vp-c-brand-1); }
.kind--fix { color: #b42318; }
.kind--update { color: #1d5fae; }
.dark .kind--fix { color: #ff9b8a; }
.dark .kind--update { color: #8fc1ff; }
svg { width: 32px; height: 32px; fill: var(--lamp); }
.road-card h3 { margin: 12px 0 8px; font-size: 18px; line-height: 1.35; letter-spacing: 0; }
.road-card div { color: var(--vp-c-text-2); font-size: 15px; line-height: 1.6; }
.road-card div :deep(p) { margin: 0; line-height: inherit; }
.road-card div :deep(p + p) { margin-top: 8px; }
</style>
