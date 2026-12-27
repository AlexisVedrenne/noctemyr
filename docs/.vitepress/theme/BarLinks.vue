<script setup lang="ts">
import { computed } from 'vue'
import { useData } from 'vitepress'
import { APP, DEMO } from '../site'

/** In the bar: the demo for everyone, and a discreet way in for those who already have an account. */
const { lang } = useData()
const t = computed(() => (lang.value === 'fr' ? { login: 'Connexion', demo: 'Essayer' } : { login: 'Log in', demo: 'Try it' }))
</script>

<template>
  <div class="bar-links">
    <a class="login" :href="APP">{{ t.login }}</a>
    <a class="demo" :href="DEMO">{{ t.demo }}</a>
  </div>
</template>

<style scoped>
.bar-links { display: flex; align-items: center; margin-left: 12px; font-size: 14px; white-space: nowrap; }
.login { padding: 0 12px; color: var(--vp-c-text-2); font-weight: 500; line-height: 36px; }
.login:hover { color: var(--vp-c-brand-1); }
.demo { padding: 0 16px; border-radius: 8px; background: var(--vp-button-brand-bg); color: var(--vp-button-brand-text); font-weight: 600; line-height: 36px; }
.demo:hover { background: var(--vp-button-brand-hover-bg); }
a:focus-visible { outline: 2px solid var(--vp-c-brand-1); outline-offset: 2px; }
/* No room: "Log in" is then in the menu and at the bottom of every page. */
@media (max-width: 1099px) { .login { display: none; } }
@media (max-width: 767px) { .bar-links { margin: 0 4px 0 8px; } .demo { padding: 0 12px; } }
@media (max-width: 359px) { .bar-links { margin: 0; } .demo { padding: 0 8px; } }
</style>
