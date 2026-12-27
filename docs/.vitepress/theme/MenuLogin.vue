<script setup lang="ts">
import { useData } from 'vitepress'
import { APP } from '../site'

/** In the phone menu, where the bar has no room for it. */
const { lang } = useData()
</script>

<template>
  <a class="menu-login" :href="APP">{{ lang === 'fr' ? 'Connexion' : 'Log in' }}</a>
</template>

<style scoped>
.menu-login { display: block; margin-top: 24px; padding: 12px 0; color: var(--vp-c-brand-1); font-size: 14px; font-weight: 600; }
</style>
