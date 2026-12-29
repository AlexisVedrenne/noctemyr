<template>
  <q-dialog ref="dialogRef" @hide="onDialogHide">
    <div class="seuil-dialog shortcuts-dialog" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead :title="t('game.shortcuts.title')" icon="mdi-keyboard-outline" :title-id="titleId" @close="onDialogCancel" />
      <div class="seuil-dialog-body">
        <dl class="keys">
          <div v-for="k in keys" :key="k.key" class="key-row">
            <dt><kbd v-for="part in k.key.split(' ')" :key="part">{{ part }}</kbd></dt>
            <dd>{{ t(k.label) }}</dd>
          </div>
        </dl>
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';
import { HUD_SHORTCUTS } from 'src/composables/game/useHudShortcuts';
import { useVoiceInput, pttKeyLabel } from 'src/composables/audio/useVoiceInput';

/** Keyboard shortcuts of the game page (key "?"). */
const props = defineProps<{ isMJ: boolean }>();
defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogCancel } = useDialogPluginComponent();
const { t } = useI18n();
const voice = useVoiceInput();
const titleId = `keys-${Math.random().toString(36).slice(2, 8)}`;

const keys = computed(() => [
  ...HUD_SHORTCUTS.filter((k) => props.isMJ || !k.gmOnly).map((k) => ({ key: k.key.toUpperCase(), label: k.label })),
  { key: props.isMJ ? 'Alt 1 … 9' : '1 … 9', label: 'game.shortcuts.quick' },
  { key: '← ↑ → ↓', label: 'game.shortcuts.move' },
  { key: t('game.shortcuts.deleteKey'), label: 'game.shortcuts.delete' },
  { key: t('game.shortcuts.escapeKey'), label: 'game.shortcuts.escape' },
  { key: t('game.shortcuts.pingKey'), label: 'game.shortcuts.ping' },
  { key: t('game.shortcuts.alertKey'), label: 'game.shortcuts.alert' },
  ...(props.isMJ ? [{ key: t('game.shortcuts.focusKey'), label: 'game.shortcuts.focus' }] : []),
  { key: pttKeyLabel(voice.pttCode.value, t), label: 'game.shortcuts.ptt' },
]);
</script>

<style scoped>
.shortcuts-dialog { width: 720px; }
.keys { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 10px 24px; margin: 0; }
.key-row { display: flex; align-items: center; gap: 12px; min-width: 0; }
.keys dt { flex: none; min-width: 64px; display: flex; gap: 4px; }
.keys dd { margin: 0; min-width: 0; color: var(--sd-ink-muted); }
kbd {
  min-width: 26px;
  padding: 2px 6px;
  border: 1px solid var(--sd-line);
  border-radius: 4px;
  background: var(--sd-night-0);
  color: var(--sd-gold);
  font: 500 0.75rem var(--sd-mono);
  text-align: center;
  white-space: nowrap;
}
</style>
