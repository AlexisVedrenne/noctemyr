<template>
  <q-page class="game-mobile-page">
    <div class="mobile-content">
      <q-icon name="mdi-cellphone-play" size="64px" color="primary" />
      <h2 class="page-title">Mode mobile</h2>
      <p class="page-sub">Interface mobile en cours de développement.</p>
      <q-btn
        no-caps unelevated
        label="Retour aux campagnes"
        icon="mdi-arrow-left"
        color="primary"
        @click="router.push({ name: 'campaign' })"
      />
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useScreen } from 'src/composables/useScreen';

const route = useRoute();
const router = useRouter();
const { isMobile } = useScreen();

// Desktop → redirige vers la page de jeu normale
if (!isMobile.value) {
  void router.replace({ name: 'gameCampaign', params: { id: route.params.id } });
}
watch(isMobile, (val) => {
  if (!val) void router.replace({ name: 'gameCampaign', params: { id: route.params.id } });
});
</script>

<style scoped lang="scss">
.game-mobile-page {
  background: var(--color-bg-base);
  min-height: 100dvh;
  display: flex;
  align-items: center;
  justify-content: center;
}

.mobile-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  text-align: center;
  padding: 24px;
  max-width: 360px;
}

.page-title {
  font-family: 'Gloock', serif;
  font-size: 1.5rem;
  font-weight: 400;
  color: var(--color-text-primary);
  margin: 0;
}

.page-sub {
  font-family: 'Inter', sans-serif;
  font-size: 14px;
  color: var(--color-text-muted);
  margin: 0;
  line-height: 1.5;
}
</style>
