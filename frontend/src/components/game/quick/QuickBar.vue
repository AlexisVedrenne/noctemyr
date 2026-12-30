<!-- Shortcuts of the character: one click rolls, the sheet stays closed. Above the selected token, or a strip on a phone. -->
<template>
  <template v-if="quick.sheetProps.value">
    <QuickActionRunner
      v-if="useActions"
      :key="`${quick.sheetProps.value.characterId}|${quick.sheetProps.value.tokenId ?? ''}`"
      v-bind="quick.sheetProps.value"
      :use="useActions"
      @actions="quick.setActions"
    />
    <section v-if="quick.loaded.value" class="qb" :class="strip ? 'qb--strip' : 'sg-surface'" :aria-label="t('game.quick.label', { name: quick.characterName.value })">
      <button
        v-for="(item, i) in quick.items.value"
        :key="item.id"
        type="button"
        class="qb-item"
        :class="{ 'qb-item--busy': quick.running.value.includes(item.id) }"
        :disabled="item.disabled"
        :aria-keyshortcuts="!strip && i < 9 ? keyName(i) : undefined"
        @click="void run(i, $event)"
      >
        <q-icon :name="item.icon" size="18px" class="qb-icon" />
        <span class="qb-name">{{ item.label }}</span>
        <kbd v-if="!strip && i < 9" class="qb-key" aria-hidden="true">{{ i + 1 }}</kbd>
        <q-tooltip v-if="item.hint || item.missing" class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 8]" max-width="320px">
          {{ item.label }} · {{ item.missing ? t('game.quick.missing') : item.hint }}
        </q-tooltip>
      </button>
      <button
        type="button" class="qb-item qb-edit" :class="{ 'qb-edit--alone': !quick.items.value.length }"
        :aria-label="t('game.quick.edit')" @click="managerOpen = true"
      >
        <q-icon :name="quick.items.value.length ? 'mdi-pencil-outline' : 'mdi-plus'" size="18px" class="qb-icon" />
        <span v-if="!quick.items.value.length" class="qb-name">{{ t('game.quick.add') }}</span>
        <q-tooltip v-else class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 8]">{{ t('game.quick.edit') }}</q-tooltip>
      </button>
    </section>
    <QuickActionsDialog v-model="managerOpen" :quick="quick" :touch="strip" />
  </template>
</template>

<script setup lang="ts">
import { ref, shallowRef, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { CampaignStore } from 'src/stores/campaign';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';
import type { UseSheetActions } from 'src/game-systems/core/sheetActions';
import type { QuickActions } from 'src/composables/game/useQuickActions';
import { useQuickActionKeys } from 'src/composables/game/useQuickActionKeys';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';
import QuickActionRunner from './QuickActionRunner.vue';
import QuickActionsDialog from './QuickActionsDialog.vue';

const props = defineProps<{
  quick: QuickActions;
  /** One line that scrolls under the finger, without keys (companion). */
  strip?: boolean;
}>();
const { t } = useI18n();
const campaign = CampaignStore();
const managerOpen = ref(false);

// The actions of the campaign's game system, loaded once.
const useActions = shallowRef<UseSheetActions | null>(null);
watch(() => campaign.currentCampaign?.gameSystemKey, async (key) => {
  useActions.value = null;
  const module = await gameSystemRegistry.get(key ?? '')?.actions?.().catch(() => null);
  if (key === campaign.currentCampaign?.gameSystemKey) useActions.value = module?.useSheetActions ?? null;
}, { immediate: true });

const keyName = (i: number) => (props.quick.isMJ.value ? `Alt+${i + 1}` : `${i + 1}`);

async function run(index: number, e: MouseEvent | KeyboardEvent) {
  try {
    await props.quick.run(index, e);
  } catch (e) {
    notify.errorNotify(apiErrorMessage(e));
  }
}
if (!props.strip) useQuickActionKeys(() => props.quick.isMJ.value, (i, e) => void run(i, e));
</script>

<style scoped>
.qb { max-width: 100%; display: flex; flex-wrap: wrap; justify-content: center; gap: 4px; padding: 4px; font-family: var(--font-mono); font-size: 0.75rem; }
.qb-item {
  position: relative; display: inline-flex; align-items: center; gap: 6px; height: var(--sg-btn); max-width: 236px; padding: 0 8px;
  border: 1px solid var(--line-soft); border-radius: 6px; background: var(--night-0); color: var(--ink); font: inherit; cursor: pointer;
  transition: border-color 0.12s, transform 80ms var(--sg-ease);
}
.qb-item:hover:not(:disabled) { border-color: var(--gold); }
.qb-item:active:not(:disabled) { transform: scale(0.96); }
.qb-item:disabled { opacity: 0.45; cursor: default; }
.qb-item:focus-visible { outline: none; box-shadow: var(--sg-focus); }
.qb-item--busy { border-color: var(--gold); }
.qb-icon { flex: none; color: var(--gold); }
.qb-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.qb-key { flex: none; min-width: 16px; padding: 0 3px; border-radius: 3px; background: var(--night-2); color: var(--ink-muted); font: inherit; font-size: 0.6875rem; line-height: 16px; text-align: center; }
.qb-edit { max-width: none; border-color: transparent; background: none; }
.qb-edit:not(.qb-edit--alone) .qb-icon { color: var(--ink-muted); }
/* Companion: one line, buttons for a finger */
.qb--strip { flex-wrap: nowrap; justify-content: flex-start; gap: 6px; padding: 6px 12px; overflow-x: auto; scrollbar-width: none; border-top: 1px solid var(--line-soft); background: var(--night-1); font-size: 0.8125rem; }
.qb--strip .qb-item { flex: none; height: 44px; max-width: 250px; padding: 0 12px; }
@media (prefers-reduced-motion: reduce) {
  .qb-item { transition: none; }
}
</style>
