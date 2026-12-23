<template>
  <q-dialog v-model="open">
    <div class="seuil-dialog seuil-dialog--narrow" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead
        :title="isWindow ? t('game.door.sound.titleWindow') : t('game.door.sound.titleDoor')"
        :subtitle="t('game.door.sound.subtitle')"
        :icon="isWindow ? 'mdi-window-closed-variant' : 'mdi-door'"
        :title-id="titleId"
        @close="open = false"
      />

      <div class="seuil-dialog-body">
        <ul class="ws-list" role="radiogroup" :aria-label="t('game.door.sound.choose')">
          <li v-for="preset in presets" :key="String(preset.value)" class="ws-row" :class="{ 'ws-row--on': current === preset.value }">
            <button
              type="button"
              role="radio"
              class="ws-pick"
              :aria-checked="current === preset.value"
              @click="select(preset.value)"
            >
              <q-icon :name="current === preset.value ? 'mdi-radiobox-marked' : 'mdi-radiobox-blank'" size="18px" class="ws-radio" />
              <span>{{ preset.label }}</span>
            </button>
            <button
              v-if="preset.value"
              type="button"
              class="ws-listen"
              :aria-label="t('game.door.sound.listen', { name: preset.label })"
              @click="listen(preset.value)"
            >
              <q-icon name="mdi-play" size="16px" />{{ t('game.door.sound.listenShort') }}
            </button>
          </li>
        </ul>
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount } from 'vue';
import { useI18n } from 'vue-i18n';
import type { WallDto } from 'src/interfaces/api/map/wallDto';
import { useDoorSound } from 'src/composables/audio/useDoorSound';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';

/** Sound of a door / window (GM, "prepare" mode, double-click on its button). */
const props = defineProps<{ wall: WallDto | null }>();
const emit = defineEmits<{ updateSound: [wallId: string, preset: string | null] }>();
const open = defineModel<boolean>({ required: true });

const { t } = useI18n();
const { playDoorSound } = useDoorSound();
const titleId = `ws-${Math.random().toString(36).slice(2, 8)}`;

const isWindow = computed(() => props.wall?.type === 'window');
const current = computed(() => props.wall?.soundPreset ?? null);

const presets = computed(() => [
  { value: null, label: t('game.toolDock.sound.none') },
  { value: 'wood', label: t('game.toolDock.sound.wood') },
  { value: 'metal', label: t('game.toolDock.sound.metal') },
  { value: 'stone', label: t('game.toolDock.sound.stone') },
  { value: 'magic', label: t('game.toolDock.sound.magic') },
  { value: 'cell', label: t('game.toolDock.sound.cell') },
]);

// Listen: opening, then closing a moment later.
let closeTimer: ReturnType<typeof setTimeout> | null = null;
function listen(preset: string) {
  if (closeTimer) clearTimeout(closeTimer);
  playDoorSound(preset, true);
  closeTimer = setTimeout(() => { closeTimer = null; playDoorSound(preset, false); }, 1100);
}
onBeforeUnmount(() => { if (closeTimer) clearTimeout(closeTimer); });

function select(preset: string | null): void {
  if (!props.wall) return;
  emit('updateSound', props.wall.id, preset);
  open.value = false;
}
</script>

<style scoped lang="scss">
.ws-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.ws-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 6px 4px 4px;
  border: 1px solid var(--sd-line-soft);
  border-radius: 6px;
  background: rgba(4, 8, 15, 0.35);
  transition: border-color 0.12s;

  &:hover { border-color: rgba(253, 200, 0, 0.35); }
  &.ws-row--on { border-color: var(--sd-gold); }
}
.ws-pick {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 36px;
  padding: 0 8px;
  border: 0;
  background: none;
  color: var(--sd-ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.ws-radio { color: var(--sd-ink-muted); }
.ws-row--on .ws-radio { color: var(--sd-gold); }
.ws-listen {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 30px;
  padding: 0 10px 0 6px;
  border: 1px solid var(--sd-line-soft);
  border-radius: 4px;
  background: none;
  color: var(--sd-ink-muted);
  font: inherit;
  font-size: 0.75rem;
  cursor: pointer;
  transition: color 0.12s, border-color 0.12s;

  &:hover { color: var(--sd-gold); border-color: var(--sd-gold); }
}
.ws-pick:focus-visible,
.ws-listen:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: 2px; }
</style>
