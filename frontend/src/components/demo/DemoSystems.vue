<template>
  <section class="demo-systems" aria-labelledby="demo-systems-title">
    <p id="demo-systems-title">{{ t('demo.systems.text', { system: gameSystemRegistry.getLabel(SAMPLE_SYSTEM), n: others.length }) }}</p>
    <ul>
      <li v-for="s in others" :key="s.key"><img v-if="s.logo" :src="s.logo" alt="" width="28" height="28" />{{ gameSystemRegistry.getLabel(s.key) }}</li>
      <li><a :href="docsUrl('systems/')" target="_blank" rel="noopener">{{ t('demo.systems.more') }}</a></li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useDocsUrl } from 'src/composables/demo/useDocsUrl';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';
import { SAMPLE_SYSTEM } from 'src/plugin/demoSession';

/** Demo instance: the sample campaign shows one game system only, this names the others. */
const { t } = useI18n();
const { docsUrl } = useDocsUrl();
const others = gameSystemRegistry.all().filter((s) => s.key !== SAMPLE_SYSTEM);
</script>

<style scoped>
.demo-systems { margin: 18px 0 0; padding: 14px 16px; border: 1px solid var(--sd-line); border-radius: 6px; }
.demo-systems p { margin: 0; color: var(--sd-ink); }
.demo-systems ul { display: flex; flex-wrap: wrap; gap: 8px 18px; margin: 12px 0 0; padding: 0; list-style: none; }
.demo-systems li { display: flex; align-items: center; gap: 8px; color: var(--sd-ink); font-weight: 600; min-height: 28px; }
.demo-systems a { color: var(--sd-gold); font-weight: 400; text-underline-offset: 3px; }
.demo-systems a:hover { color: var(--sd-gold-hover); }
.demo-systems a:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: 3px; }
</style>
