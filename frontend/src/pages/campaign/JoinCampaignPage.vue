<template>
  <AuthShell :title="$t('campaign.join.title')">
    <div v-if="state === 'loading'" class="auth-banner auth-banner--info">
      <q-spinner size="16px" />
      <span>{{ $t('campaign.join.checking') }}</span>
    </div>

    <template v-else-if="state === 'invalid'">
      <div class="auth-banner auth-banner--error" role="alert">
        <q-icon name="mdi-alert-circle-outline" size="18px" />
        <span>{{ $t('campaign.join.invalid') }}</span>
      </div>
      <q-btn unelevated rounded no-caps class="full-width auth-submit q-mt-sm" :label="$t('campaign.join.toCampaigns')" :to="{ name: 'campaign' }" />
    </template>

    <!-- What the link leads to, before joining -->
    <template v-else-if="preview">
      <div class="join-preview">
        <p class="join-invited">{{ preview.alreadyMember ? $t('campaign.join.alreadyMember') : $t('campaign.join.invitedTo') }}</p>
        <p class="join-name">{{ preview.campaignName }}</p>
        <p v-if="preview.worldName" class="join-line">
          <q-icon name="mdi-earth" size="16px" /> {{ $t('campaign.join.worldLine', { name: preview.worldName }) }}
        </p>
        <p v-if="preview.gmPseudo" class="join-line">
          <q-icon name="mdi-crown-outline" size="16px" /> {{ $t('campaign.join.gmLine', { name: preview.gmPseudo }) }}
        </p>
      </div>

      <div v-if="errorMsg" class="auth-banner auth-banner--error" role="alert">
        <q-icon name="mdi-alert-circle-outline" size="18px" />
        <span>{{ errorMsg }}</span>
      </div>

      <q-btn
        v-if="preview.alreadyMember"
        unelevated rounded no-caps class="full-width auth-submit q-mt-sm"
        :label="$t('campaign.join.openBtn')"
        :to="{ name: 'gameCampaign', params: { id: preview.campaignId } }"
      />
      <q-btn
        v-else
        unelevated rounded no-caps class="full-width auth-submit q-mt-sm"
        :label="$t('campaign.join.joinBtn')"
        :loading="joining"
        @click="join"
      />
      <div class="auth-link">
        <router-link :to="{ name: 'campaign' }">{{ $t('campaign.join.notNow') }}</router-link>
      </div>
    </template>
  </AuthShell>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import axios from 'axios';
import { api } from 'src/boot/axios';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';
import { CampaignStore } from 'src/stores/campaign';
import AuthShell from 'src/components/graphic/AuthShell.vue';

type Preview = { campaignId: string; campaignName: string | null; worldName: string | null; gmPseudo: string | null; alreadyMember: boolean };

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const campaignStore = CampaignStore();

const state = ref<'loading' | 'invalid' | 'ready'>('loading');
const preview = ref<Preview | null>(null);
const joining = ref(false);
const errorMsg = ref('');
const token = () => String(route.params['token'] ?? '');

// The route requires a session (login first, then back here): show what the link leads to.
onMounted(async () => {
  if (!token()) { state.value = 'invalid'; return; }
  try {
    const { data } = await api.get<Preview>(`campaign/join/${encodeURIComponent(token())}`);
    preview.value = data;
    state.value = 'ready';
  } catch (e: unknown) {
    if (axios.isAxiosError(e) && e.response?.status === 404) state.value = 'invalid';
    else { state.value = 'ready'; errorMsg.value = apiErrorMessage(e); }
  }
});

async function join() {
  if (!preview.value) return;
  joining.value = true;
  errorMsg.value = '';
  try {
    const { data } = await api.post<{ campaignId: string }>(`campaign/join/${encodeURIComponent(token())}`);
    await campaignStore.fetchAll();
    notify.doneNotify(t('campaign.join.welcome', { name: preview.value.campaignName ?? '' }));
    await router.push({ name: 'gameCampaign', params: { id: data.campaignId } });
  } catch (e: unknown) {
    errorMsg.value = apiErrorMessage(e);
  } finally {
    joining.value = false;
  }
}
</script>

<style scoped>
.join-preview {
  text-align: center;
  margin: 4px 0 8px;
}

.join-invited {
  margin: 0;
  font-size: 13px;
  color: #4B5563;
}

.join-name {
  margin: 4px 0 8px;
  font-family: 'Gloock', serif;
  font-size: 1.4rem;
  color: #1E1B4B;
}

.join-line {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin: 2px 0;
  font-size: 13px;
  color: #4B5563;
}
</style>
