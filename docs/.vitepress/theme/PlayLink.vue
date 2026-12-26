<script setup lang="ts">
import { useData } from 'vitepress'
import { APP } from '../site'

/** "Play", in the bar: opens the project's own instance. */
const { lang } = useData()
</script>

<template>
  <a class="play-link" :href="APP">{{ lang === 'fr' ? 'Jouer' : 'Play' }}</a>
</template>

<style scoped>
.play-link {
  margin-left: 16px;
  padding: 0 16px;
  border: 1px solid var(--vp-c-brand-1);
  border-radius: 8px;
  color: var(--vp-c-brand-1);
  font-size: 14px;
  font-weight: 600;
  line-height: 34px;
  white-space: nowrap;
}
.play-link:hover { background: var(--vp-c-brand-3); color: #111827; }
.play-link:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 2px; }
@media (max-width: 767px) { .play-link { margin: 0 4px 0 8px; padding: 0 12px; } }
</style>
