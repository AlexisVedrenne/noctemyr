<template>
  <section ref="root" class="home-heroes" :aria-labelledby="`${uid}-title`">
    <div class="home-head">
      <h2 :id="`${uid}-title`">{{ t('home.heroes.title') }}</h2>
      <span class="rule" aria-hidden="true" />
      <router-link v-if="heroes.length" :to="{ name: 'character' }" class="more">{{ t('home.heroes.all') }}</router-link>
    </div>
    <div v-if="heroes.length" class="heroes">
      <router-link
        v-for="h in heroes.slice(0, MAX)"
        :key="h.id"
        class="hero-card tilt"
        :to="{ name: 'character', query: { open: h.id } }"
      >
        <span class="portrait" :style="{ background: colorFor(h.id) }" aria-hidden="true">
          <img v-if="portrait(h)" :src="portrait(h)!" alt="" loading="lazy" />
          <template v-else>{{ initialOf(h.name) }}</template>
        </span>
        <b>{{ h.name }}</b>
        <small>{{ h.campaign?.name ?? '' }}</small>
        <span class="glare" aria-hidden="true" />
      </router-link>
    </div>
    <p v-else class="heroes-empty">{{ t('home.heroes.empty') }}</p>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import { mediaUrl } from 'src/utils/mediaUrl';
import { useTilt } from 'src/composables/useTilt';
import { colorFor, initialOf } from './homeModel';

defineProps<{ heroes: CharacterDto[] }>();

const MAX = 6;
const { t } = useI18n();
const uid = `heroes-${Math.random().toString(36).slice(2, 8)}`;
const root = ref<HTMLElement | null>(null);
useTilt(root);

function portrait(h: CharacterDto): string | null {
  const id = h.mediaFileId ?? h.tokenMediaFileId;
  return id ? mediaUrl(id, true) : null;
}
</script>

<style scoped>
.home-head { display: flex; align-items: center; gap: 16px; margin-bottom: 24px; }
.home-head h2 { font-size: 2rem; margin: 0; line-height: 1.1; color: var(--ink); }
.rule { flex: 1; height: 1px; min-width: 40px; background: linear-gradient(90deg, var(--line), transparent); }
.more { display: inline-flex; align-items: center; min-height: 44px; color: var(--gold); font-family: var(--font-display); font-size: 1rem; text-decoration: none; }
.more:hover { text-decoration: underline; text-underline-offset: 4px; }

.heroes { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
.hero-card {
  position: relative; display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center;
  padding: 16px 8px; border-radius: 8px; background: var(--night-1); border: 1px solid var(--line-soft);
  color: var(--ink); text-decoration: none; transform-style: preserve-3d;
  transition: border-color 0.2s, transform 0.25s var(--ease-out);
}
.hero-card:hover { border-color: var(--gold-line); }
.portrait {
  width: 64px; height: 64px; border-radius: 50%; overflow: hidden; display: grid; place-items: center;
  font-family: var(--font-display); font-size: 1.5rem; color: #111827;
  border: 2px solid var(--gold-line); box-shadow: 0 0 16px rgba(253, 200, 0, 0.25); transform: translateZ(20px);
}
.portrait img { width: 100%; height: 100%; object-fit: cover; display: block; }
.hero-card b { font-family: var(--font-display); font-weight: 400; font-size: 1rem; line-height: 1.2; transform: translateZ(12px); max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hero-card small { font-size: 0.75rem; color: var(--ink-muted); line-height: 1.3; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.glare {
  position: absolute; inset: 0; border-radius: inherit; pointer-events: none; opacity: 0; transition: opacity 0.2s;
  background: radial-gradient(circle at var(--gx, 50%) var(--gy, 50%), rgba(255, 255, 255, 0.18), transparent 60%);
}
.hero-card:hover .glare { opacity: 1; }
.heroes-empty { margin: 0; color: var(--ink-muted); }
@media (max-width: 760px) {
  .heroes { grid-template-columns: repeat(2, 1fr); }
}
</style>
