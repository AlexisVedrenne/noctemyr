<template>
  <q-dialog v-model="open" persistent>
    <div class="combat-dialog combat-dialog--batch">
      <div class="header-bar" />

      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-account-multiple-plus-outline" size="15px" />
        </div>
        <div class="header-title">{{ $t('game.combatPanel.batch.title') }}</div>
        <q-btn flat round dense icon="mdi-close" color="white" size="sm" @click="open = false" />
      </div>

      <div class="dialog-body">
        <div v-if="batchItems.length === 0" class="no-participants text-center">
          {{ $t('game.combatPanel.batch.allJoined') }}
        </div>
        <template v-else>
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
              <q-checkbox dense dark v-model="item.selected" color="primary" @click.stop />

              <q-avatar size="30px" :color="avatarColor(item.token.character.name)">
                <img
                  v-if="item.token.character.mediaFileId"
                  :src="mediaUrl(item.token.character.mediaFileId, true)"
                />
                <span v-else class="avatar-letter-sm">{{ item.token.character.name.charAt(0).toUpperCase() }}</span>
              </q-avatar>

              <span class="col batch-name ellipsis">{{ item.token.character.name }}</span>

              <div class="init-badge" :class="{ 'init-badge--active': item.selected }">
                <q-icon name="mdi-dice-d20" size="10px" />
                <span class="init-val">{{ item.initiative }}</span>
              </div>
              <q-btn
                flat round dense size="xs"
                icon="mdi-dice-multiple-outline" color="blue-grey-5"
                @click.stop="rerollInitiative(item)"
              >
                <q-tooltip>{{ $t('game.combatPanel.batch.tooltipReroll') }}</q-tooltip>
              </q-btn>
            </div>
          </div>
        </template>
      </div>

      <div class="dialog-footer">
        <button class="btn-cancel" @click="open = false">{{ $t('common.cancel') }}</button>
        <q-btn
          v-if="batchItems.length > 0"
          :label="$t('game.combatPanel.batch.addBtn', { count: batchSelectedCount })"
          icon="mdi-plus"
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
import { useCombatRules } from 'src/composables/useCombatRules';

const { t: $t } = useI18n();

/** GM: add the stage's tokens not yet in the fight, each with a rolled initiative. */
const props = defineProps<{ stageId: string | null }>();
const open = defineModel<boolean>({ required: true });

const combatStore = CombatStore();
const campaignStore = CampaignStore();
const tokenStore = TokenStore();
const { rollInitiativeForToken } = useCombatRules();

interface BatchItem { token: TokenDto; selected: boolean; initiative: number }
const batchItems = ref<BatchItem[]>([]);
const batchLoading = ref(false);

const batchSelectedCount = computed(() => batchItems.value.filter((i) => i.selected).length);
const batchAllSelected = computed(() => batchItems.value.length > 0 && batchItems.value.every((i) => i.selected));
const batchSomeSelected = computed(() => batchItems.value.some((i) => i.selected));

watch(open, (isOpen) => {
  if (!isOpen) return;
  const joinedTokenIds = new Set(
    (combatStore.session?.participants ?? []).map((p) => p.tokenId).filter(Boolean),
  );
  batchItems.value = tokenStore.getTokensByStage(props.stageId)
    .filter((t) => !joinedTokenIds.has(t.id))
    .map((t) => ({ token: t, selected: true, initiative: rollInitiativeForToken(t) }));
});

function rerollInitiative(item: BatchItem) {
  item.initiative = rollInitiativeForToken(item.token);
}

function toggleBatchAll(val: boolean) {
  batchItems.value.forEach((i) => { i.selected = val; });
}

async function onBatchJoin() {
  if (!campaignStore.currentCampaignId || !combatStore.session) return;
  const selected = batchItems.value.filter((i) => i.selected);
  if (selected.length === 0) return;
  batchLoading.value = true;
  try {
    // Same path as a player joining: links the token (HP read from its sheet) and
    // inserts by initiative; the server refuses a token already in the fight.
    for (const item of selected) {
      await combatStore.joinWithToken(
        campaignStore.currentCampaignId,
        combatStore.session.id,
        { tokenId: item.token.id, initiative: item.initiative },
      );
    }
    open.value = false;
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
