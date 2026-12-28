<script setup lang="ts">
import { computed } from 'vue'
import { useData, withBase } from 'vitepress'
import { APP } from '../site'

/** Under every page: the footer of the site only shows on the home page. */
const { lang } = useData()
const links = computed(() => (lang.value === 'fr'
  ? [['/fr/roadmap', 'Roadmap'], ['/fr/legal/', 'Mentions légales'], ['/fr/legal/privacy', 'Confidentialité'], [APP, 'Connexion']]
  : [['/roadmap', 'Roadmap'], ['/legal/', 'Legal notice'], ['/legal/privacy', 'Privacy'], [APP, 'Log in']]))
</script>

<template>
  <p class="legal-links">
    <a v-for="[href, label] in links" :key="href" :href="withBase(href!)">{{ label }}</a>
  </p>
</template>

<style scoped>
.legal-links { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 24px; margin: 32px 0 0; font-size: 14px; }
.legal-links a { padding: 8px 0; color: var(--vp-c-text-2); text-decoration: underline; text-underline-offset: 3px; }
.legal-links a:hover { color: var(--vp-c-brand-1); }
</style>
