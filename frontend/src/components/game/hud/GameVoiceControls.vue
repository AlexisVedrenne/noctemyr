<template>
  <footer class="voice" :class="{ 'voice--talk': voice.speaking.value }">
    <button
      type="button"
      class="sg-btn sg-btn--sm voice-toggle"
      :aria-pressed="voice.enabled.value"
      :aria-label="voice.enabled.value ? t('game.connectedPlayers.micDisable') : t('game.connectedPlayers.micEnable')"
      @click="void voice.toggle()"
    >
      <q-icon :name="toggleIcon" size="18px" />
      <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 8]">
        {{ voice.enabled.value ? t('game.connectedPlayers.micDisable') : t('game.connectedPlayers.micEnable') }} (U)
      </q-tooltip>
    </button>

    <!-- State: live meter (automatic), talk key (push-to-talk), or off -->
    <div class="voice-state">
      <template v-if="voice.enabled.value && voice.mode.value === 'ptt'">
        <span class="voice-hold" :class="{ 'voice-hold--on': voice.keyHeld.value }">
          {{ t('game.voice.hold', { key: keyLabel }) }}
        </span>
      </template>
      <div
        v-else-if="voice.enabled.value && voice.micActive.value"
        class="voice-meter"
        role="meter"
        :aria-label="t('game.voice.meter')"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="Math.round(voice.level01.value * 100)"
      >
        <i class="voice-meter-fill" :style="{ transform: `scaleX(${voice.level01.value})` }" />
        <i class="voice-meter-mark" :style="{ left: `${voice.threshold01.value * 100}%` }" />
      </div>
      <span v-else class="voice-off">{{ t('game.connectedPlayers.micOff') }}</span>
    </div>

    <button type="button" class="sg-btn sg-btn--sm voice-settings-btn" :aria-label="t('game.voice.settings')">
      <q-icon name="mdi-tune-variant" size="18px" />
      <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 8]">{{ t('game.voice.settings') }}</q-tooltip>
      <q-menu class="sg-pop voice-menu" anchor="top left" self="bottom left" :offset="[0, 10]" @hide="voice.cancelRecording(); recording = false">
        <div class="vm">
          <header class="vm-head">
            <q-icon name="mdi-account-voice" size="18px" />
            <span>{{ t('game.voice.title') }}</span>
          </header>
          <p class="vm-privacy">{{ t('game.voice.privacy') }}</p>

          <label class="vm-label">{{ t('game.voice.device') }}</label>
          <q-select
            :model-value="voice.deviceId.value"
            :options="deviceOptions"
            emit-value
            map-options
            dense
            outlined
            dark
            options-dark
            popup-content-class="sg-pop"
            class="vm-select"
            :aria-label="t('game.voice.device')"
            @update:model-value="(id: string) => void voice.setDevice(id)"
          />
          <p v-if="namesHidden" class="vm-hint">{{ t('game.voice.deviceHint') }}</p>

          <label class="vm-label">{{ t('game.voice.mode') }}</label>
          <q-btn-toggle
            :model-value="voice.mode.value"
            :options="[
              { label: t('game.voice.modeAuto'), value: 'auto' },
              { label: t('game.voice.modePtt'), value: 'ptt' },
            ]"
            spread
            no-caps
            dense
            unelevated
            toggle-color="primary"
            toggle-text-color="dark"
            class="vm-mode"
            @update:model-value="(m: VoiceMode) => void voice.setMode(m)"
          />

          <template v-if="voice.mode.value === 'auto'">
            <div class="vm-row">
              <label class="vm-label">{{ t('game.voice.sensitivity') }}</label>
              <q-toggle
                :model-value="voice.autoSensitivity.value"
                :label="t('game.voice.auto')"
                dense
                dark
                color="primary"
                @update:model-value="(v: boolean) => voice.setAutoSensitivity(v)"
              />
            </div>
            <div class="voice-meter voice-meter--big" :class="{ 'voice-meter--talk': voice.speaking.value }" aria-hidden="true">
              <i class="voice-meter-fill" :style="{ transform: `scaleX(${voice.level01.value})` }" />
              <i class="voice-meter-mark" :style="{ left: `${voice.threshold01.value * 100}%` }" />
            </div>
            <q-slider
              v-if="!voice.autoSensitivity.value"
              :model-value="voice.sensitivity.value"
              :min="0"
              :max="1"
              :step="0.02"
              dark
              color="primary"
              :aria-label="t('game.voice.sensitivity')"
              @update:model-value="(v: number | null) => voice.setSensitivity(v ?? 0.6)"
            />
            <p class="vm-hint">{{ voice.autoSensitivity.value ? t('game.voice.autoHint') : t('game.voice.manualHint') }}</p>
            <p v-if="!voice.micActive.value" class="vm-hint">{{ t('game.voice.meterOff') }}</p>
          </template>

          <template v-else>
            <label class="vm-label">{{ t('game.voice.key') }}</label>
            <button type="button" class="vm-key" :class="{ 'vm-key--rec': recording }" @click="recordKey">
              <kbd>{{ recording ? t('game.voice.keyRecord') : keyLabel }}</kbd>
            </button>
            <p class="vm-hint">{{ t('game.voice.keyHint') }}</p>
          </template>
        </div>
      </q-menu>
    </button>
  </footer>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useVoiceInput, pttKeyLabel, type VoiceMode } from 'src/composables/audio/useVoiceInput';

/** Voice controls of the party panel: on / off, live meter or talk key, settings pop-over. */
const { t } = useI18n();
const voice = useVoiceInput();
const recording = ref(false);

const keyLabel = computed(() => pttKeyLabel(voice.pttCode.value, t));
const toggleIcon = computed(() => {
  if (!voice.enabled.value) return 'mdi-microphone-off';
  return voice.mode.value === 'ptt' ? 'mdi-microphone-message' : 'mdi-microphone';
});

const namesHidden = computed(() => voice.devices.value.length > 0 && voice.devices.value.every((d) => !d.label));
const deviceOptions = computed(() => {
  const list = voice.devices.value;
  const sys = list.find((d) => d.deviceId === 'default');
  const sysName = sys?.label.replace(/^[^-–]*[-–]\s*/, '') ?? '';
  return [
    { label: sysName ? t('game.voice.deviceDefaultNamed', { name: sysName }) : t('game.voice.deviceDefault'), value: '' },
    ...list.filter((d) => d.deviceId !== 'default').map((d, i) => ({
      label: d.label || t('game.connectedPlayers.micFallback', { n: i + 1 }),
      value: d.deviceId,
    })),
  ];
});

async function recordKey() {
  if (recording.value) { voice.cancelRecording(); recording.value = false; return; }
  recording.value = true;
  await voice.recordPttKey();
  recording.value = false;
}
</script>

<style scoped>
.voice { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-top: 1px solid var(--line-soft); }
.voice-toggle[aria-pressed='true'] { background: var(--ok); color: #0a0c14; }
.voice--talk .voice-toggle[aria-pressed='true'] { box-shadow: 0 0 0 3px rgba(74, 222, 128, 0.35); }
.voice-state { flex: 1; min-width: 0; display: flex; align-items: center; }
.voice-off { font-size: 0.6875rem; color: var(--ink-muted); }
.voice-hold {
  font-size: 0.6875rem;
  color: var(--ink-muted);
  padding: 2px 8px;
  border: 1px solid var(--line-soft);
  border-radius: 999px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: background 120ms, color 120ms, border-color 120ms;
}
.voice-hold--on { background: var(--ok); border-color: var(--ok); color: #0a0c14; }

.voice-meter { position: relative; flex: 1; height: 6px; border-radius: 3px; background: rgba(255, 255, 255, 0.1); overflow: hidden; }
.voice-meter-fill {
  position: absolute;
  inset: 0;
  transform-origin: left;
  background: linear-gradient(90deg, #4b5563, #9ca3af);
  transition: transform 60ms linear;
}
.voice--talk .voice-meter-fill,
.voice-meter--talk .voice-meter-fill { background: linear-gradient(90deg, #16a34a, #4ade80); }
.voice-meter-mark { position: absolute; top: -2px; bottom: -2px; width: 2px; margin-left: -1px; background: var(--gold); }
/* In the pop-over's column: no flex growth (it would squash the height to 0). */
.voice-meter--big { flex: none; height: 10px; border-radius: 5px; margin: 4px 0 2px; }
</style>

<style>
/* Pop-over (rattached to <body>): */
.voice-menu { width: 340px; }
.voice-menu .vm { display: flex; flex-direction: column; gap: 6px; padding: 12px 14px 14px; }
.voice-menu .vm-head { display: flex; align-items: center; gap: 8px; font-family: var(--font-display); font-size: 1.05rem; color: var(--gold); }
.voice-menu .vm-privacy { margin: 0 0 4px; font-size: 0.6875rem; color: var(--ink-muted); line-height: 1.4; }
.voice-menu .vm-label { margin-top: 6px; font-size: 0.6875rem; letter-spacing: 0.06em; text-transform: uppercase; color: var(--ink-muted); }
.voice-menu .vm-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 6px; }
.voice-menu .vm-row .vm-label { margin-top: 0; }
.voice-menu .vm-hint { margin: 0; font-size: 0.6875rem; color: var(--ink-muted); line-height: 1.4; }
.voice-menu .vm-mode { border: 1px solid var(--line-soft); border-radius: 6px; overflow: hidden; }
.voice-menu .vm-mode .q-btn { font-size: 0.75rem; padding: 6px 4px; white-space: nowrap; }
.voice-menu .vm-key {
  align-self: flex-start;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}
.voice-menu .vm-key kbd {
  display: inline-block;
  min-width: 44px;
  padding: 4px 10px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--night-0);
  color: var(--gold);
  font: 500 0.8125rem var(--font-mono);
  text-align: center;
}
.voice-menu .vm-key--rec kbd { border-color: var(--gold); box-shadow: 0 0 0 3px rgba(253, 200, 0, 0.25); color: var(--ink); }
.voice-menu .vm-key:focus-visible kbd { box-shadow: var(--sg-focus); }
</style>
