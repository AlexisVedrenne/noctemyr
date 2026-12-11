<template>
  <AuthShell :title="$t('campaign.join.title')" :ambiance="scenery">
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
        <!-- Sound off: hear the table anyway (the click is the consent). -->
        <q-btn
          v-if="scenery && !enabled"
          flat
          no-caps
          class="join-listen"
          :icon="listening ? 'mdi-stop' : 'mdi-music-note'"
          :label="listening ? $t('ambiances.picker.stop') : $t('ambiances.picker.listen')"
          :aria-pressed="listening"
          @click="toggleListen"
        />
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
        <router-link class="seuil-text-btn" :to="{ name: 'campaign' }">{{ $t('campaign.join.notNow') }}</router-link>
      </div>
    </template>
  </AuthShell>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import axios from 'axios';
import { api } from 'src/boot/axios';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';
import { CampaignStore } from 'src/stores/campaign';
import AuthShell from 'src/components/graphic/AuthShell.vue';
import { ambianceOf } from 'src/ambiances/catalog';
import { useAmbianceSound } from 'src/ambiances/useAmbianceSound';

type Preview = {
  campaignId: string; campaignName: string | null; worldName: string | null; gmPseudo: string | null; alreadyMember: boolean;
  ambianceKey?: string | null; gameSystemKey?: string | null;
};

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const campaignStore = CampaignStore();

const state = ref<'loading' | 'invalid' | 'ready'>('loading');
const preview = ref<Preview | null>(null);
const joining = ref(false);
const errorMsg = ref('');
const token = () => String(route.params['token'] ?? '');

// The table's scenery and music, before joining it.
const scenery = computed(() => (preview.value ? ambianceOf(preview.value) : null));
const { enabled, setAmbiance, preview: listenTo, previewing } = useAmbianceSound();
const listening = computed(() => !!previewing.value);
watch(scenery, (key) => setAmbiance(key));
function toggleListen() {
  listenTo(listening.value ? null : scenery.value);
}
onBeforeUnmount(() => {
  if (previewing.value) listenTo(null);
  setAmbiance(null);
});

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
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  margin: 0 0 8px;
}

.join-invited {
  margin: 0;
  font-size: 0.75rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--ink-muted);
}

.join-name {
  margin: 8px 0;
  font-family: var(--font-display);
  font-size: 2rem;
  line-height: 1.15;
  color: var(--ink);
}

.join-line {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin: 2px 0;
  font-size: 0.875rem;
  color: var(--ink-muted);
}
.join-line .q-icon { color: var(--gold); }
.join-listen { margin-top: 8px; min-height: 40px; }
</style>
