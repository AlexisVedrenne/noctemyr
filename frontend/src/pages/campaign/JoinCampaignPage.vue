<template>
  <div class="join-page">
    <div class="join-card">
      <div class="join-card-header">
        <q-icon name="mdi-sword-cross" size="36px" color="primary" />
        <h1 class="join-title">Rejoindre une campagne</h1>
      </div>

      <template v-if="loading">
        <q-spinner color="primary" size="40px" class="q-mt-md" />
        <p class="join-hint">Vérification du lien…</p>
      </template>

      <template v-else-if="error">
        <q-icon name="mdi-alert-circle-outline" size="40px" color="negative" class="q-mt-md" />
        <p class="join-error">{{ error }}</p>
        <q-btn no-caps class="btn-action q-mt-sm" label="Retour à l'accueil" icon="mdi-home" @click="router.push({ name: 'campaign' })" />
      </template>

      <template v-else-if="!session.getToken()">
        <p class="join-hint">Connectez-vous pour rejoindre la campagne.</p>
        <q-btn no-caps class="btn-action q-mt-sm" label="Se connecter" icon="mdi-login" @click="redirectToLogin" />
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { CampaignStore } from 'src/stores/campaign';
import session from 'src/plugin/localStorage';

const route = useRoute();
const router = useRouter();
const campaignStore = CampaignStore();

const loading = ref(false);
const error = ref<string | null>(null);

onMounted(async () => {
  const token = route.params['token'] as string;
  if (!token) { error.value = 'Lien invalide.'; return; }

  if (!session.getToken()) return;

  loading.value = true;
  const campaignId = await campaignStore.joinViaCampaignInvite(token);
  loading.value = false;

  if (campaignId) {
    await router.push({ name: 'gameCampaign', params: { id: campaignId } });
  } else {
    error.value = 'Lien d\'invitation invalide ou expiré.';
  }
});

function redirectToLogin() {
  const token = route.params['token'] as string;
  void router.push({ name: 'login', query: { redirect: `/campaign/join/${token}` } });
}
</script>

<style scoped lang="scss">
.join-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(ellipse at 60% 40%, rgba(99, 102, 241, 0.12) 0%, transparent 70%),
              linear-gradient(180deg, #0d0920 0%, #100c2a 100%);
}

.join-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  background: rgba(20, 17, 56, 0.82);
  backdrop-filter: blur(24px);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 20px;
  padding: 40px 48px;
  max-width: 420px;
  width: 90vw;
  text-align: center;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.4);
}

.join-card-header {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}

.join-title {
  font-family: 'Gloock', serif;
  font-size: 1.5rem;
  color: #EEF2FF;
  margin: 0;
}

.join-hint {
  font-size: 0.85rem;
  color: rgba(165, 180, 252, 0.65);
  margin: 0;
  font-family: 'Inter', sans-serif;
}

.join-error {
  font-size: 0.85rem;
  color: #F87171;
  margin: 0;
  font-family: 'Inter', sans-serif;
}

.btn-action {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 6px 20px !important;
  border-radius: 8px !important;
}
</style>
