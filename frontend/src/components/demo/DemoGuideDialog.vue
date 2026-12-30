<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <div class="seuil-dialog" role="dialog" aria-labelledby="demo-guide-title">
      <SeuilDialogHead
        :title="t(`demo.guide.${seat}.title`)"
        :subtitle="t(`demo.guide.${seat}.subtitle`)"
        icon="mdi-map-marker-question-outline"
        title-id="demo-guide-title"
        @close="onDialogCancel"
      />
      <div class="seuil-dialog-body">
        <ol class="demo-steps">
          <li v-for="step in STEPS[seat]" :key="step.key">
            <q-icon :name="step.icon" size="22px" aria-hidden="true" />
            <div>
              <strong>{{ t(`demo.guide.${seat}.${step.key}.name`) }}</strong>
              <p>{{ t(`demo.guide.${seat}.${step.key}.how`) }}</p>
            </div>
          </li>
        </ol>
        <DemoSystems />
        <p class="demo-note">{{ t('demo.guide.note') }}</p>
      </div>
      <div class="seuil-dialog-foot">
        <q-btn v-if="seat === 'gm'" flat no-caps class="seuil-dialog-cancel" :label="t('demo.bar.asPlayer')" @click="onDialogOK()" />
        <q-btn unelevated no-caps class="seuil-dialog-ok" :label="t('demo.guide.go')" @click="onDialogCancel" />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';
import DemoSystems from 'src/components/demo/DemoSystems.vue';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';
import type { DemoSeat } from 'src/plugin/demoSession';

/** Demo instance: a few things to try, for each seat. OK = open the player's seat. */
defineProps<{ seat: DemoSeat }>();
defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();
const { t } = useI18n();

const STEPS: Record<DemoSeat, { key: string; icon: string }[]> = {
  gm: [
    { key: 'door', icon: 'mdi-door-open' },
    { key: 'sky', icon: 'mdi-weather-lightning-rainy' },
    { key: 'pack', icon: 'mdi-account-group-outline' },
    { key: 'fight', icon: 'mdi-sword-cross' },
    { key: 'crypt', icon: 'mdi-stairs-down' },
  ],
  player: [
    { key: 'move', icon: 'mdi-cursor-move' },
    { key: 'sheet', icon: 'mdi-account-details-outline' },
    { key: 'bar', icon: 'mdi-lightning-bolt-outline' },
    { key: 'target', icon: 'mdi-target' },
    { key: 'dice', icon: 'mdi-dice-d20-outline' },
  ],
};
</script>

<style scoped>
.demo-steps { display: grid; gap: 14px; margin: 0; padding: 0; list-style: none; }
.demo-steps li { display: flex; gap: 12px; }
.demo-steps .q-icon { flex: none; color: var(--sd-gold); }
.demo-steps p { margin: 2px 0 0; color: var(--sd-ink-muted); }
.demo-note { margin: 16px 0 0; color: var(--sd-ink-muted); font-size: 0.8125rem; }
</style>
