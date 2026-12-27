<script setup lang="ts">
import { useData } from 'vitepress'

/** Under the buttons of the home page: what the demo gives, before clicking. */
const { frontmatter } = useData()
</script>

<template>
  <p v-if="frontmatter.demoNote" class="hero-note">{{ frontmatter.demoNote }}</p>
</template>

<style scoped>
.hero-note { margin-top: 16px; color: var(--vp-c-text-2); font-size: 14px; line-height: 20px; }
@media (max-width: 959px) { .hero-note { text-align: center; } }
</style>
