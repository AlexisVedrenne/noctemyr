<script setup lang="ts">
import { DEMO } from '../site'

/** Button to the demo inside a page, with an optional line under it. */
defineProps<{ label: string; note?: string }>()
</script>

<template>
  <div class="try-demo">
    <a :href="DEMO">{{ label }}</a>
    <p v-if="note">{{ note }}</p>
  </div>
</template>

<style scoped>
.try-demo { margin: 24px 0 32px; text-align: center; }
.try-demo a { display: inline-block; padding: 12px 24px; border-radius: 24px; background: var(--vp-button-brand-bg); color: var(--vp-button-brand-text); font-weight: 600; line-height: 24px; text-decoration: none; }
.try-demo a:hover { background: var(--vp-button-brand-hover-bg); color: var(--vp-button-brand-hover-text); }
.try-demo a:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 3px; }
.try-demo p { margin: 8px 0 0; color: var(--vp-c-text-2); font-size: 14px; }
</style>
