<template>
  <button
    type="button"
    class="rail-item sound-btn"
    :class="{ 'sound-btn--on': enabled, 'sound-btn--still': reduced }"
    :aria-label="enabled ? t('sound.buttonOn') : t('sound.buttonOff')"
    :aria-pressed="enabled"
  >
    <span class="eq" aria-hidden="true"><i /><i /><i /></span>
    <q-tooltip v-if="!menuOpen" :anchor="tooltipAnchor" :self="tooltipSelf" :offset="[14, 0]">
      {{ enabled ? t('sound.buttonOn') : t('sound.buttonOff') }}
    </q-tooltip>
    <q-menu
      v-model="menuOpen"
      :anchor="menuAnchor"
      :self="menuSelf"
      :offset="[12, 0]"
      class="sound-menu"
    >
      <div class="sound-panel">
        <div class="sound-title">{{ t('sound.title') }}</div>
        <q-toggle
          :model-value="enabled"
          :label="t('sound.toggle')"
          left-label
          class="sound-toggle"
          @update:model-value="setEnabled"
        />
        <div class="sound-knobs">
          <SeuilKnob
            v-for="s in sliders"
            :key="s.key"
            :model-value="s.model.value"
            :label="s.label"
            :default-value="s.def"
            :size="60"
            @update:model-value="(v) => { s.model.value = v; }"
            @change="onChange(s.key)"
          />
        </div>
        <p class="sound-hint">{{ t('sound.hint') }}</p>
        <button type="button" class="replay seuil-text-btn" @click="replayThreshold">{{ t('sound.replayThreshold') }}</button>
      </div>
    </q-menu>
  </button>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useLocalAudioMix } from 'src/composables/audio/useLocalAudioMix';
import SeuilKnob from 'src/components/seuil/SeuilKnob.vue';
import { useRoute, useRouter } from 'vue-router';
import { useAmbianceSound } from 'src/ambiances/useAmbianceSound';
import { useThreshold } from 'src/composables/ui/useThreshold';
import { useReducedMotion } from 'src/composables/ui/useReducedMotion';

const props = withDefaults(defineProps<{
  /** Where the panel opens: beside a vertical rail, or above a bottom bar. */
  placement?: 'right' | 'top';
}>(), { placement: 'right' });

const { t } = useI18n();
const { enabled, setEnabled, play } = useAmbianceSound();
const { musicVolume, ambientVolume, sfxVolume } = useLocalAudioMix();
const { reduced } = useReducedMotion();
const menuOpen = ref(false);
const route = useRoute();
const router = useRouter();
const { requestReplay } = useThreshold();

/** The entry screen of the home page, again (it lives on the home page). */
function replayThreshold() {
  menuOpen.value = false;
  requestReplay();
  if (route.name !== 'home') void router.push({ name: 'home' });
}

const sliders = computed(() => [
  { key: 'music', label: t('sound.music'), model: musicVolume, def: 1 },
  { key: 'ambient', label: t('sound.ambient'), model: ambientVolume, def: 1 },
  { key: 'sfx', label: t('sound.effects'), model: sfxVolume, def: 0.7 },
]);

/** The effects level is heard with a short tick when released. */
function onChange(key: string) {
  if (key === 'sfx') play('tick');
}

const menuAnchor = computed(() => (props.placement === 'right' ? 'center right' : 'top middle'));
const menuSelf = computed(() => (props.placement === 'right' ? 'center left' : 'bottom middle'));
const tooltipAnchor = computed(() => (props.placement === 'right' ? 'center right' : 'top middle'));
const tooltipSelf = computed(() => (props.placement === 'right' ? 'center left' : 'bottom middle'));
</script>

<style scoped>
.eq {
  display: flex;
  align-items: flex-end;
  gap: 3px;
  height: 18px;
}
.eq i {
  width: 3px;
  height: 5px;
  border-radius: 1px;
  background: currentColor;
}
/* Plus précis que .rail-item (MainLayout), qui donne la couleur grise du rail. */
.rail-item.sound-btn--on { color: var(--gold); }
.sound-btn--on .eq i { animation: eq 1s ease-in-out infinite; }
.sound-btn--on .eq i:nth-child(2) { animation-delay: -0.3s; }
.sound-btn--on .eq i:nth-child(3) { animation-delay: -0.6s; }
@keyframes eq {
  0%, 100% { height: 5px; }
  50% { height: 18px; }
}
/* Less motion: the bars stand still (a :global(html…) prefix would compile to a rule on <html>). */
.sound-btn--still.sound-btn--on .eq i { animation: none; height: 12px; }

.sound-panel {
  width: 280px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.sound-title {
  font-family: var(--font-display);
  font-size: 1.25rem;
  color: var(--ink);
}
.sound-toggle {
  justify-content: space-between;
  font-family: var(--font-display);
  font-size: 1rem;
  color: var(--ink);
}
.sound-toggle :deep(.q-toggle__label) { flex: 1; }
.sound-knobs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
.sound-hint {
  margin: 0;
  font-size: 0.75rem;
  color: var(--ink-muted);
}
.replay {
  align-self: flex-start;
  min-height: 32px;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  color: var(--gold);
  font-family: var(--font-display);
  font-size: 0.875rem;
}
.replay { --cartouche-inset: -2px -12px; margin-left: 12px; }
</style>
