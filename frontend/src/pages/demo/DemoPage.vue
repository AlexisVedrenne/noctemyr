<template>
  <AuthShell :title="t('demo.page.title')" :subtitle="t('demo.page.subtitle')">
    <div v-if="ended" class="auth-banner auth-banner--info q-mb-md" role="status">
      <q-icon name="mdi-timer-sand-complete" size="18px" />
      <span>{{ t('demo.page.ended') }} <a class="demo-after" :href="docsUrl('#after-the-demo')">{{ t('demo.page.after') }}</a></span>
    </div>

    <ul class="demo-facts">
      <li>{{ t('demo.page.own') }}</li>
      <li>{{ t('demo.page.time', { time: duration, idle: status?.idleMinutes ?? 30 }) }}</li>
      <li>{{ t('demo.systems.page', { system: gameSystemRegistry.getLabel(SAMPLE_SYSTEM), n: gameSystemRegistry.all().length - 1 }) }}</li>
      <li>{{ t('demo.page.limits') }}</li>
      <li v-if="isMobile">{{ t('demo.page.phone') }}</li>
    </ul>

    <div v-if="errorMsg" class="auth-banner auth-banner--error" role="alert">
      <q-icon name="mdi-alert-circle-outline" size="18px" />
      <span>{{ errorMsg }}</span>
    </div>

    <q-btn
      v-if="hasTable"
      unelevated
      rounded
      no-caps
      class="full-width auth-submit q-mt-md"
      :label="t('demo.page.resume')"
      @click="resume"
    />
    <q-btn
      v-else
      unelevated
      rounded
      no-caps
      class="full-width auth-submit q-mt-md"
      :label="t('demo.page.start')"
      :loading="loading"
      :disable="!status"
      @click="start"
    />
    <div class="auth-link">
      <button v-if="hasTable" type="button" class="seuil-text-btn demo-restart" :disabled="loading" @click="start">{{ t('demo.page.restart') }}</button>
      <a v-else class="seuil-text-btn" :href="docsUrl()">{{ t('demo.page.learnMore') }}</a>
    </div>
    <!-- Asked by the licence of the maps: visible without opening anything. -->
    <p class="auth-link demo-credits">
      {{ t('demo.page.credits') }}
      <a class="seuil-text-btn" :href="docsUrl('play/credits')" target="_blank" rel="noopener">{{ t('demo.bar.credits') }}</a>
    </p>
    <p v-if="legalLinks.length" class="auth-link demo-legal">
      <a v-for="link in legalLinks" :key="link.href" class="seuil-text-btn" :href="link.href" target="_blank" rel="noopener">{{ link.label }}</a>
    </p>
  </AuthShell>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import axios from 'axios';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import AuthShell from 'src/components/graphic/AuthShell.vue';
import { api } from 'src/boot/axios';
import { useScreen } from 'src/composables/ui/useScreen';
import { useInstanceLinks } from 'src/composables/ui/useInstanceLinks';
import { useDocsUrl } from 'src/composables/demo/useDocsUrl';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';
import { UserDtoSchema } from 'src/interfaces/api/user/userDto';
import { apiErrorMessage } from 'src/plugin/apiError';
import { demoOver, demoSession, demoTable, SAMPLE_SYSTEM, setDemoTable } from 'src/plugin/demoSession';

/** Demo instance, the way in: a table of one's own, without an account. */
interface SeatDto { token: string; user: unknown }
interface StartDto { campaignId: string; secondsLeft: number; gameMaster: SeatDto; player: SeatDto }

const { t, locale } = useI18n();
const router = useRouter();
const { isMobile } = useScreen();
const { docsUrl } = useDocsUrl();
const { legalLinks } = useInstanceLinks();
interface DemoStatus { enabled: boolean; tableMinutes: number; idleMinutes: number }
const status = ref<DemoStatus | null>(null);
const loading = ref(false);
const errorMsg = ref('');
const hasTable = computed(() => !!demoTable.value && !!demoSession());
// Ended while they were away: the table is still in the browser, without a session.
const ended = computed(() => !hasTable.value && (demoOver.value || !!demoTable.value));
const duration = computed(() => {
  const minutes = status.value?.tableMinutes ?? 180;
  return minutes % 60 ? t('demo.page.minutes', { n: minutes }) : t('demo.page.hours', { n: minutes / 60 }, minutes / 60);
});

onMounted(async () => {
  try {
    const { data } = await api.get<DemoStatus>('demo/status');
    if (data.enabled) status.value = data;
    else await router.replace({ name: 'login' });
  } catch (e: unknown) {
    errorMsg.value = apiErrorMessage(e);
  }
});

function seat(dto: SeatDto) {
  return { accessToken: dto.token, user: UserDtoSchema.parse(dto.user) };
}

/** The page is loaded again: the live connection and the stores start with the new session. */
function openGame(campaignId: string) {
  window.location.hash = `#/game/${campaignId}`;
  window.location.reload();
}

async function start() {
  loading.value = true;
  errorMsg.value = '';
  try {
    const { data } = await api.post<StartDto>('demo/start', { language: locale.value === 'fr' ? 'fr' : 'en' });
    setDemoTable({
      campaignId: data.campaignId,
      endsAt: Date.now() + data.secondsLeft * 1000,
      gm: seat(data.gameMaster),
      player: seat(data.player),
    });
    openGame(data.campaignId);
  } catch (e: unknown) {
    const tooMany = axios.isAxiosError(e) && e.response?.status === 429;
    errorMsg.value = tooMany ? t('demo.page.tooMany') : apiErrorMessage(e);
    loading.value = false;
  }
}

function resume() {
  if (demoTable.value) openGame(demoTable.value.campaignId);
}
</script>

<style scoped>
.demo-facts { display: grid; gap: 8px; margin: 0 0 16px; padding-left: 20px; }
.demo-after { color: inherit; font-weight: 600; }
.demo-credits { margin: 16px 0 0; text-align: center; font-size: 0.75rem; }
.demo-legal { margin: 4px 0 0; font-size: 0.75rem; }
.demo-restart { border: 0; background: none; cursor: pointer; }
</style>
