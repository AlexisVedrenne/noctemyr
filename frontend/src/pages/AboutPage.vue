<template>
  <AuthShell :title="$t('about.title')" :subtitle="$t('about.subtitle')" width="600px">
    <p class="about-text">{{ $t('about.license') }}</p>
    <div class="about-links">
      <q-btn
        v-for="link in links"
        :key="link.href"
        outline no-caps
        color="primary"
        class="about-link"
        :icon="link.icon"
        :label="link.label"
        :href="link.href"
        target="_blank"
        rel="noopener"
      />
    </div>

    <h2 class="about-head">{{ $t('about.creditsTitle') }}</h2>
    <ul class="about-list">
      <li>{{ $t('about.fonts') }}</li>
      <li>{{ $t('about.sounds') }}</li>
      <li>
        <a :href="THUNDER_URL" target="_blank" rel="noopener">{{ $t('about.thunder') }}</a>
        (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC-BY 4.0</a>).
      </li>
    </ul>

    <h2 class="about-head">{{ $t('about.srdTitle') }}</h2>
    <p class="about-text about-text--small">{{ $t('about.srd') }}</p>

    <h2 class="about-head">{{ $t('about.aiTitle') }}</h2>
    <p class="about-text">{{ $t('about.ai') }}</p>

    <p v-if="legalLinks.length" class="about-legal">
      <a v-for="link in legalLinks" :key="link.href" :href="link.href" target="_blank" rel="noopener">{{ link.label }}</a>
    </p>

    <div class="auth-link">
      <router-link class="seuil-text-btn" :to="{ name: signedIn ? 'home' : 'login' }">{{ $t('about.back') }}</router-link>
    </div>
  </AuthShell>
</template>

<script setup lang="ts">
// Licence, link to the source code (AGPL, section 13) and credits. Open to everyone, signed in or not.
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import AuthShell from 'src/components/graphic/AuthShell.vue';
import { DOCS_URL, SOURCE_URL } from 'src/config/project';
import { useInstanceLinks } from 'src/composables/ui/useInstanceLinks';
import { useLocale } from 'src/composables/ui/useLocale';
import session from 'src/plugin/localStorage';

const THUNDER_URL = 'https://opengameart.org/content/thunder-lightning-ambience-field-recording';

const { t } = useI18n();
const { locale } = useLocale();
const { legalLinks } = useInstanceLinks();
const signedIn = !!session.getSession();

const links = computed(() => [
  { icon: 'mdi-code-tags', label: t('about.source'), href: SOURCE_URL },
  { icon: 'mdi-book-open-variant', label: t('about.docs'), href: locale.value === 'fr' ? `${DOCS_URL}/fr/` : `${DOCS_URL}/` },
  { icon: 'mdi-scale-balance', label: t('about.licenses'), href: `${SOURCE_URL}/blob/HEAD/NOTICE.md` },
]);
</script>

<style scoped>
.about-text { margin: 0; color: var(--ink); font-size: 0.9375rem; line-height: 1.55; }
.about-text--small { font-size: 0.8125rem; color: var(--ink-muted); overflow-wrap: anywhere; }
.about-links { display: flex; flex-wrap: wrap; gap: 8px; margin: 8px 0; }
.about-link { flex: 1 1 160px; min-height: 44px; border-radius: 8px; }
.about-head {
  margin: 16px 0 0;
  font-family: var(--font-display);
  font-weight: 400;
  font-size: 1.15rem;
  line-height: 1.3;
  color: var(--gold);
}
.about-list { margin: 0; padding-left: 20px; color: var(--ink); font-size: 0.875rem; line-height: 1.55; }

.about-legal { display: flex; flex-wrap: wrap; gap: 4px 20px; margin: 16px 0 0; font-size: 0.875rem; }
.about-legal a, .about-list a { color: var(--gold); }
</style>
