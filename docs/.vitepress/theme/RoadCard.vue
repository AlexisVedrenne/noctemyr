<script setup lang="ts">
import { ICONS } from './roadIcons'

/** One thing to come: an icon and never a picture, so that nobody takes it for something already there. */
defineProps<{ icon: keyof typeof ICONS; title: string }>()
</script>

<template>
  <article class="road-card">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICONS[icon]" /></svg>
    <h3>{{ title }}</h3>
    <div><slot /></div>
  </article>
</template>

<style scoped>
.road-card { position: relative; overflow: hidden; padding: 24px; border: 1px var(--style) var(--edge); border-radius: 12px; background: var(--vp-c-bg-soft); }
.road-card::before { content: ''; position: absolute; inset: 0; background: radial-gradient(260px circle at var(--x, 50%) var(--y, -400px), rgba(253, 200, 0, 0.16), transparent); pointer-events: none; }
svg { width: 32px; height: 32px; fill: var(--lamp); }
.road-card h3 { margin: 12px 0 8px; font-size: 18px; line-height: 1.35; letter-spacing: 0; }
.road-card div { color: var(--vp-c-text-2); font-size: 15px; line-height: 1.6; }
.road-card div :deep(p) { margin: 0; line-height: inherit; }
.road-card div :deep(p + p) { margin-top: 8px; }
</style>
