<!-- Right click (or long press) on a button of the sheet marked `data-shortcut`: adds it to the bar, or takes it off. -->
<template>
  <q-menu v-if="quick" v-model="open" :target="target" no-parent-event class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 4]">
    <q-list dense>
      <q-item v-close-popup clickable :disable="!pinned && quick.full.value" @click="void toggle()">
        <q-item-section avatar><q-icon :name="pinned ? 'mdi-pin-off-outline' : 'mdi-pin-outline'" size="18px" /></q-item-section>
        <q-item-section>{{ t(pinned ? 'game.quick.unpin' : quick.full.value ? 'game.quick.full' : 'game.quick.pin') }}</q-item-section>
      </q-item>
    </q-list>
  </q-menu>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { injectQuickActions } from 'src/composables/game/useQuickActions';
import { SHORTCUT_ATTRIBUTE } from 'src/game-systems/core/sheetActions';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';

const props = defineProps<{ characterId: string }>();
const { t } = useI18n();
const quick = injectQuickActions();

const open = ref(false);
const target = shallowRef<Element | false>(false);
const key = ref('');
const pinned = computed(() => !!quick?.isPinned(key.value));

/** Called by the sheet with its `contextmenu` events. */
async function onContextMenu(e: MouseEvent) {
  const el = (e.target as Element | null)?.closest?.(`[${SHORTCUT_ATTRIBUTE}]`);
  const found = el?.getAttribute(SHORTCUT_ATTRIBUTE);
  // Another character's sheet (opened from a settings window), or a key the system did not declare.
  if (!quick || !el || !found || !quick.loaded.value || quick.characterId.value !== props.characterId) return;
  if (!quick.actions.value.some((a) => a.key === found)) return;
  e.preventDefault();
  open.value = false;
  key.value = found;
  target.value = el;
  await nextTick();
  open.value = true;
}
async function toggle() {
  try {
    await quick?.toggle(key.value);
  } catch (e) {
    notify.errorNotify(apiErrorMessage(e));
  }
}
defineExpose({ onContextMenu });
</script>
