<template>
  <q-dialog v-model="open" persistent>
    <div class="seuil-dialog seuil-dialog--narrow cb-batch" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead
        :title="t('game.combatPanel.batch.title')"
        :subtitle="t('game.combatPanel.batch.hint')"
        icon="mdi-account-multiple-plus-outline"
        :title-id="titleId"
        @close="open = false"
      />

      <div class="seuil-dialog-body">
        <p v-if="batchItems.length === 0" class="cb-empty">{{ t('game.combatPanel.batch.allJoined') }}</p>
        <template v-else>
          <q-checkbox
            dense
            :model-value="batchAllSelected ? true : batchSomeSelected ? null : false"
            :label="t('game.combatPanel.batch.selectAll')"
            class="cb-all"
            @update:model-value="toggleBatchAll(!batchAllSelected)"
          />
          <ul class="cb-list">
            <li v-for="item in batchItems" :key="item.token.id">
              <label class="cb-row" :class="{ 'cb-row--on': item.selected }">
                <q-checkbox v-model="item.selected" dense :aria-label="item.label" />
                <CombatPortrait :character="item.token.character" :name="item.token.character.name" :size="30" />
                <span class="cb-name">{{ item.label }}</span>
              </label>
            </li>
          </ul>
        </template>

        <div v-if="failures.length" class="dialog-error" role="alert">
          <q-icon name="mdi-alert-circle-outline" size="16px" />
          <div>
            <div v-for="f in failures" :key="f">{{ f }}</div>
          </div>
        </div>
      </div>

      <div class="seuil-dialog-foot">
        <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('common.cancel')" @click="open = false" />
        <q-btn
          v-if="batchItems.length > 0"
          unelevated no-caps class="seuil-dialog-ok" icon="mdi-dice-d20"
          :label="t('game.combatPanel.batch.addBtn', { count: batchSelectedCount })"
          :disable="batchSelectedCount === 0 || batchLoading"
          :loading="batchLoading"
          @click="onBatchJoin"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { ref, computed, watch } from 'vue';
import { CombatStore } from 'src/stores/combat';
import { CampaignStore } from 'src/stores/campaign';
import { TokenStore } from 'src/stores/token';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import { tokenLabels } from 'src/utils/tokenLabel';
import { apiErrorMessage } from 'src/plugin/apiError';
import { useEscapeToCancel } from 'src/composables/ui/useEscapeToCancel';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';
import CombatPortrait from './CombatPortrait.vue';

const { t } = useI18n();

/** GM: bring the level's tokens not yet in the fight; the server rolls each one's initiative. */
const props = defineProps<{ stageId: string | null }>();
const open = defineModel<boolean>({ required: true });

const titleId = `cb-batch-${Math.random().toString(36).slice(2, 8)}`;
const combatStore = CombatStore();
const campaignStore = CampaignStore();
const tokenStore = TokenStore();

interface BatchItem { token: TokenDto; label: string; selected: boolean }
const batchItems = ref<BatchItem[]>([]);
const batchLoading = ref(false);
const failures = ref<string[]>([]);

const batchSelectedCount = computed(() => batchItems.value.filter((i) => i.selected).length);
const batchAllSelected = computed(() => batchItems.value.length > 0 && batchItems.value.every((i) => i.selected));
const batchSomeSelected = computed(() => batchItems.value.some((i) => i.selected));

watch(open, (isOpen) => {
  if (!isOpen) return;
  failures.value = [];
  const joinedTokenIds = new Set(
    (combatStore.session?.participants ?? []).map((p) => p.tokenId).filter(Boolean),
  );
  const stageTokens = tokenStore.getTokensByStage(props.stageId);
  const labels = tokenLabels(stageTokens);
  batchItems.value = stageTokens
    .filter((x) => !joinedTokenIds.has(x.id))
    .map((x) => ({ token: x, label: labels.get(x.id) ?? x.character.name, selected: true }));
});

// Mounted with the panel even when closed: takes the key only while open (otherwise Escape is lost for the whole page).
useEscapeToCancel(() => { if (!batchLoading.value) open.value = false; }, () => !open.value || !!document.querySelector('.q-menu'));

function toggleBatchAll(val: boolean) {
  batchItems.value.forEach((i) => { i.selected = val; });
}

/** One join per token (the server rolls and places each); refused ones stay listed with the reason. */
async function onBatchJoin() {
  if (!campaignStore.currentCampaignId || !combatStore.session) return;
  const selected = batchItems.value.filter((i) => i.selected);
  if (selected.length === 0) return;
  batchLoading.value = true;
  failures.value = [];
  const done = new Set<string>();
  try {
    for (const item of selected) {
      try {
        await combatStore.joinWithToken(campaignStore.currentCampaignId, combatStore.session.id, { tokenId: item.token.id });
        done.add(item.token.id);
      } catch (e: unknown) {
        failures.value.push(t('game.combatPanel.batch.failed', { name: item.label, reason: apiErrorMessage(e) }));
      }
    }
    batchItems.value = batchItems.value.filter((i) => !done.has(i.token.id));
    if (failures.value.length === 0) open.value = false;
  } finally {
    batchLoading.value = false;
  }
}
</script>

<style scoped>
.cb-empty { margin: 0; padding: 16px 0; text-align: center; font-size: 0.8125rem; color: var(--sd-ink-muted); }
.cb-all { color: var(--sd-ink-muted); font-size: 0.8125rem; }
.cb-list { display: flex; flex-direction: column; gap: 2px; max-height: 320px; overflow-y: auto; margin: 0; padding: 0; list-style: none; border-top: 1px solid var(--sd-line-soft); padding-top: 6px; }
.cb-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 4px;
  cursor: pointer;
  transition: background 0.12s;
}
.cb-row:hover { background: rgba(16, 33, 74, 0.7); }
.cb-row--on { background: rgba(253, 200, 0, 0.06); }
.cb-name { flex: 1; min-width: 0; font-size: 0.8125rem; color: var(--sd-ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
