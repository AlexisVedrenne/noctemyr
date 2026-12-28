<template>
  <div class="demo-bar" :class="[`demo-bar--${place}`, { 'demo-bar--ending': minutesLeft <= 10 }]">
    <button type="button" class="demo-pill" :aria-label="t('demo.bar.label', { time: timeLeft })">
      <q-icon name="mdi-timer-sand" size="16px" />
      <span>{{ t('demo.bar.title') }}</span>
      <span class="demo-time">{{ timeLeft }}</span>
      <q-icon name="mdi-chevron-down" size="16px" />
      <q-menu class="sg-pop demo-menu" :anchor="place === 'map' ? 'bottom left' : 'top left'" :self="place === 'map' ? 'top left' : 'bottom left'" :offset="[0, 6]">
        <q-list style="min-width: 260px">
          <q-item-label header>{{ t(`demo.bar.seat.${seat}`) }}</q-item-label>
          <q-item v-if="seat === 'gm'" v-close-popup clickable @click="openPlayer">
            <q-item-section avatar><q-icon name="mdi-account-switch-outline" size="20px" /></q-item-section>
            <q-item-section>{{ t('demo.bar.asPlayer') }}</q-item-section>
          </q-item>
          <q-item v-close-popup clickable @click="openGuide">
            <q-item-section avatar><q-icon name="mdi-map-marker-question-outline" size="20px" /></q-item-section>
            <q-item-section>{{ t('demo.bar.guide') }}</q-item-section>
          </q-item>
          <q-item v-close-popup clickable tag="a" :href="docsUrl('systems/')" target="_blank" rel="noopener">
            <q-item-section avatar><q-icon name="mdi-dice-multiple-outline" size="20px" /></q-item-section>
            <q-item-section>{{ t('demo.bar.systems') }}</q-item-section>
          </q-item>
          <q-item v-close-popup clickable tag="a" :href="docsUrl('#after-the-demo')" target="_blank" rel="noopener">
            <q-item-section avatar><q-icon name="mdi-account-group-outline" size="20px" /></q-item-section>
            <q-item-section>{{ t('demo.bar.after') }}</q-item-section>
          </q-item>
          <q-item v-close-popup clickable tag="a" :href="docsUrl('play/credits')" target="_blank" rel="noopener">
            <q-item-section avatar><q-icon name="mdi-palette-outline" size="20px" /></q-item-section>
            <q-item-section>{{ t('demo.bar.credits') }}</q-item-section>
          </q-item>
          <q-item v-close-popup clickable :to="{ name: 'demo' }">
            <q-item-section avatar><q-icon name="mdi-logout" size="20px" /></q-item-section>
            <q-item-section>{{ t('demo.bar.leave') }}</q-item-section>
          </q-item>
        </q-list>
      </q-menu>
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue';
import { useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';
import DemoGuideDialog from 'src/components/demo/DemoGuideDialog.vue';
import { useDemoCountdown } from 'src/composables/demo/useDemoCountdown';
import { useScreen } from 'src/composables/ui/useScreen';
import { useDocsUrl } from 'src/composables/demo/useDocsUrl';
import { demoSeat, demoTable } from 'src/plugin/demoSession';

/** Demo instance: time left, the player's seat in a second tab, what to try. Above every page of the visitor's table. */
const GUIDE_SEEN = 'noctaris-demo-guide';

const { t } = useI18n();
const $q = useQuasar();
const route = useRoute();
const { minutesLeft, timeLeft } = useDemoCountdown();
const seat = demoSeat();
/** A corner each page leaves free: beside the tools of the map, beside the rail, above the tabs of a phone. */
const { isMobile } = useScreen();
const place = computed(() => (route.name === 'gameCampaign' ? 'map' : route.name === 'gameCampaignMobile' || isMobile.value ? 'tabs' : 'rail'));
const { docsUrl } = useDocsUrl();

function openPlayer() {
  const id = demoTable.value?.campaignId;
  if (id) window.open(`${window.location.pathname}#/game/${id}?seat=player`, '_blank');
}

function openGuide() {
  $q.dialog({ component: DemoGuideDialog, componentProps: { seat } }).onOk(openPlayer);
}

// Once per tab, when the map opens: each seat has its own list.
watch(() => route.name, (name) => {
  if (name !== 'gameCampaign' || sessionStorage.getItem(GUIDE_SEEN) === seat) return;
  sessionStorage.setItem(GUIDE_SEEN, seat);
  openGuide();
}, { immediate: true });
</script>

<style scoped>
.demo-bar { position: fixed; z-index: 2900; }
.demo-bar--map { left: 70px; top: 64px; }
.demo-bar--rail { left: 92px; bottom: 12px; }
.demo-bar--tabs { left: 12px; bottom: 82px; }
.demo-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 0 12px;
  border: 1px solid #FDC800;
  border-radius: 8px;
  background: #04080F;
  color: #FFFFFF;
  font: 500 0.8125rem var(--font-mono, monospace);
  cursor: pointer;
}
.demo-pill:hover { background: #0B1626; }
.demo-pill:focus-visible { outline: 2px solid #FFFFFF; outline-offset: 2px; }
.demo-time { color: #FDC800; font-variant-numeric: tabular-nums; }
.demo-bar--ending .demo-pill { border-color: #F87171; }
.demo-bar--ending .demo-time { color: #FCA5A5; }
</style>
