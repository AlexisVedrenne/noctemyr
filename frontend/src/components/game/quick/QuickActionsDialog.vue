<template>
  <q-dialog v-model="open">
    <div class="seuil-dialog seuil-dialog--wide quick-dialog" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead :title="t('game.quick.title')" :subtitle="quick.characterName.value" icon="mdi-lightning-bolt-outline" :title-id="titleId" @close="open = false" />

      <div class="seuil-dialog-body">
        <div v-if="error" class="dialog-error" role="alert"><q-icon name="mdi-alert-circle-outline" size="18px" />{{ error }}</div>

        <!-- In the bar -->
        <section :aria-labelledby="`${titleId}-bar`">
          <h3 :id="`${titleId}-bar`" class="qd-title">{{ t('game.quick.inBar', { n: quick.items.value.length, max: MAX_QUICK_ACTIONS }) }}</h3>
          <p v-if="!quick.items.value.length" class="qd-hint">{{ t('game.quick.empty') }}</p>
          <ol v-else class="qd-list">
            <li v-for="(item, i) in quick.items.value" :key="item.id" class="qd-row">
              <q-icon :name="item.icon" size="18px" class="qd-icon" />
              <span class="qd-name">{{ item.label }}</span>
              <span class="qd-detail">{{ item.missing ? t('game.quick.missing') : item.hint }}</span>
              <q-btn flat round dense size="sm" icon="mdi-chevron-up" :disable="i === 0 || busy" :aria-label="t('game.quick.up', { name: item.label })" @click="act(() => quick.move(i, -1))" />
              <q-btn flat round dense size="sm" icon="mdi-chevron-down" :disable="i === quick.items.value.length - 1 || busy" :aria-label="t('game.quick.down', { name: item.label })" @click="act(() => quick.move(i, 1))" />
              <q-btn flat round dense size="sm" icon="mdi-close" :disable="busy" :aria-label="t('game.quick.remove', { name: item.label })" @click="act(() => quick.remove(item.id))" />
            </li>
          </ol>
        </section>

        <!-- What the sheet offers -->
        <section v-for="group in groups" :key="group.name" :aria-label="group.name">
          <h3 class="qd-title">{{ group.name }}</h3>
          <div class="qd-chips">
            <button
              v-for="a in group.actions" :key="a.key" type="button" class="qd-chip" :aria-pressed="quick.isPinned(a.key)"
              :disabled="busy || (quick.full.value && !quick.isPinned(a.key))" @click="act(() => quick.toggle(a.key))"
            >
              <q-icon :name="quick.isPinned(a.key) ? 'mdi-check' : a.icon" size="16px" />{{ a.label }}
            </button>
          </div>
        </section>
        <p v-if="groups.length && !touch" class="qd-hint">{{ t('game.quick.pinHint') }}</p>

        <!-- Any roll -->
        <section :aria-labelledby="`${titleId}-free`">
          <h3 :id="`${titleId}-free`" class="qd-title">{{ t('game.quick.free') }}</h3>
          <form class="qd-free" @submit.prevent="addFree">
            <q-input v-model="label" outlined dense stack-label maxlength="60" class="qd-free-name" :label="t('game.quick.freeName')" />
            <q-input v-model="formula" outlined dense stack-label maxlength="30" class="qd-free-formula" :label="t('game.quick.freeFormula')" placeholder="1d20+3" />
            <q-btn type="submit" unelevated no-caps class="seuil-dialog-ok" :disable="!label.trim() || !formula.trim() || quick.full.value || busy" :label="t('game.quick.freeAdd')" />
          </form>
        </section>
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';
import { MAX_QUICK_ACTIONS, type QuickActions } from 'src/composables/game/useQuickActions';
import type { SheetAction } from 'src/game-systems/core/sheetActions';
import { apiErrorMessage } from 'src/plugin/apiError';

/** Arranging the shortcut bar: its order, the actions of the sheet, free rolls. Each change is saved at once. */
const props = defineProps<{
  quick: QuickActions;
  /** On a phone: no right click to speak of. */
  touch?: boolean | undefined;
}>();
const open = defineModel<boolean>({ required: true });
const { t } = useI18n();
const titleId = `quick-${Math.random().toString(36).slice(2, 8)}`;

const groups = computed(() => {
  const map = new Map<string, SheetAction[]>();
  for (const a of props.quick.actions.value) map.set(a.group, [...(map.get(a.group) ?? []), a]);
  return [...map].map(([name, actions]) => ({ name, actions }));
});

const label = ref('');
const formula = ref('');
const error = ref('');
watch(open, () => { error.value = ''; });
const busy = computed(() => props.quick.saving.value);

/** True once saved; the server's reason is shown here otherwise, and what was typed stays. */
async function act(change: () => Promise<void>): Promise<boolean> {
  error.value = '';
  try {
    await change();
    return true;
  } catch (e) {
    error.value = apiErrorMessage(e);
    return false;
  }
}
async function addFree() {
  if (await act(() => props.quick.addFree(label.value.trim(), formula.value.trim()))) {
    label.value = '';
    formula.value = '';
  }
}
</script>

<style scoped>
.qd-title { margin: 0 0 8px; font: 500 0.75rem var(--sd-mono); letter-spacing: 0.08em; text-transform: uppercase; line-height: 1.4; color: var(--sd-ink-muted); }
.qd-hint { margin: 0; font-size: 0.8125rem; color: var(--sd-ink-muted); }
.qd-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.qd-row { display: flex; align-items: center; gap: 8px; padding: 4px 6px 4px 10px; border: 1px solid var(--sd-line-soft); border-radius: 6px; background: var(--sd-night-0); }
.qd-icon { flex: none; color: var(--sd-gold); }
.qd-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.qd-detail { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font: 400 0.75rem var(--sd-mono); color: var(--sd-ink-muted); }
.qd-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.qd-chip {
  display: inline-flex; align-items: center; gap: 6px; min-height: 34px; padding: 4px 10px; border: 1px solid var(--sd-line-soft);
  border-radius: 6px; background: var(--sd-night-0); color: inherit; font: inherit; font-size: 0.8125rem; cursor: pointer;
}
.qd-chip:hover:not(:disabled) { border-color: var(--sd-gold); }
.qd-chip[aria-pressed='true'] { border-color: var(--sd-gold); color: var(--sd-gold); }
.qd-chip:disabled { opacity: 0.45; cursor: default; }
.qd-chip:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: 2px; }
.qd-free { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.qd-free-name { flex: 2 1 180px; }
.qd-free-formula { flex: 1 1 110px; }
@media (pointer: coarse) {
  .qd-chip { min-height: 44px; }
  .qd-row :deep(.q-btn) { min-width: 40px; min-height: 40px; }
}
</style>
