<template>
  <q-dialog v-model="open" persistent>
    <div class="combat-dialog combat-dialog--batch">
      <div class="header-bar" />
      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-account-multiple-plus-outline" size="15px" />
        </div>
        <div class="header-title">{{ $t('game.combatPanel.batch.title') }}</div>
        <q-btn flat round dense icon="mdi-close" color="white" size="sm" :aria-label="$t('common.close')" @click="open = false" />
      </div>

      <div class="dialog-body">
        <div v-if="batchItems.length === 0" class="no-participants text-center">
          {{ $t('game.combatPanel.batch.allJoined') }}
        </div>
        <template v-else>
          <div class="batch-hint">{{ $t('game.combatPanel.batch.hint') }}</div>
          <div class="batch-select-all">
            <q-checkbox
              dense dark
              :model-value="batchAllSelected"
              :indeterminate="batchSomeSelected && !batchAllSelected"
              @update:model-value="toggleBatchAll"
              :label="$t('game.combatPanel.batch.selectAll')"
              color="primary"
              class="text-caption"
            />
          </div>
          <q-separator dark style="border-color: rgba(167,139,250,0.12); margin-bottom:6px" />
          <div class="batch-list">
            <div
              v-for="item in batchItems"
              :key="item.token.id"
              class="batch-row"
              :class="{ 'batch-row--selected': item.selected }"
              @click="item.selected = !item.selected"
            >
              <q-checkbox dense dark v-model="item.selected" color="primary" :aria-label="item.label" @click.stop />
              <q-avatar size="30px" :color="avatarColor(item.token.character.name)">
                <img
                  v-if="item.token.character.mediaFileId"
                  :src="mediaUrl(item.token.character.mediaFileId, true)"
                  alt=""
                />
                <span v-else class="avatar-letter-sm">{{ item.token.character.name.charAt(0).toUpperCase() }}</span>
              </q-avatar>
              <span class="col batch-name ellipsis">{{ item.label }}</span>
            </div>
          </div>
        </template>

        <div v-if="failures.length" class="dialog-error" role="alert">
          <q-icon name="mdi-alert-circle-outline" size="16px" />
          <div>
            <div v-for="f in failures" :key="f">{{ f }}</div>
          </div>
        </div>
      </div>

      <div class="dialog-footer">
        <button type="button" class="btn-cancel" @click="open = false">{{ $t('common.cancel') }}</button>
        <q-btn
          v-if="batchItems.length > 0"
          :label="$t('game.combatPanel.batch.addBtn', { count: batchSelectedCount })"
          icon="mdi-dice-d20"
          no-caps
          class="btn-submit"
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
import { mediaUrl } from 'src/utils/mediaUrl';
import { avatarColor } from 'src/utils/avatarColor';
import { tokenLabels } from 'src/utils/tokenLabel';
import { apiErrorMessage } from 'src/plugin/apiError';
import { useEscapeToCancel } from 'src/composables/useEscapeToCancel';

const { t: $t } = useI18n();

/** GM: bring the level's tokens not yet in the fight; the server rolls each one's initiative. */
const props = defineProps<{ stageId: string | null }>();
const open = defineModel<boolean>({ required: true });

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
    .filter((t) => !joinedTokenIds.has(t.id))
    .map((t) => ({ token: t, label: labels.get(t.id) ?? t.character.name, selected: true }));
});

useEscapeToCancel(() => { if (open.value && !batchLoading.value) open.value = false; }, () => !!document.querySelector('.q-menu'));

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
        failures.value.push($t('game.combatPanel.batch.failed', { name: item.label, reason: apiErrorMessage(e) }));
      }
    }
    batchItems.value = batchItems.value.filter((i) => !done.has(i.token.id));
    if (failures.value.length === 0) open.value = false;
  } finally {
    batchLoading.value = false;
  }
}
</script>

<style scoped lang="scss">
@use './combat-dialog';

/* ── Batch dialog internals ─────────────────────────────── */
.batch-select-all {
  padding: 0 4px 2px;
  color: rgba(165, 180, 252, 0.55);
}

.batch-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 300px;
  overflow-y: auto;

  &::-webkit-scrollbar { width: 3px; }
  &::-webkit-scrollbar-track { background: transparent; }
  &::-webkit-scrollbar-thumb { background: rgba(99, 102, 241, 0.25); border-radius: 2px; }
}

.batch-row {
  display: flex;
  align-items: center;
  padding: 6px 8px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 120ms ease;
  gap: 6px;

  &:hover { background: rgba(99, 102, 241, 0.06); }
  &--selected { background: rgba(99, 102, 241, 0.08); }
}

.batch-name {
  font-size: 12px;
  color: #EEF2FF;
}
</style>
