<template>
  <div v-if="gameSystemKey && !fixedTab" class="tab-bar" role="tablist" @keydown.left.prevent="switchTab" @keydown.right.prevent="switchTab">
    <button
      type="button"
      role="tab"
      class="tab-item"
      :class="{ 'tab-active': tab === 'sheet' }"
      :aria-selected="tab === 'sheet'"
      :tabindex="tab === 'sheet' ? 0 : -1"
      @click="tab = 'sheet'"
    >
      <q-icon name="mdi-dice-d20" size="13px" />
      <span>{{ t('game.characterSheet.tabSheet') }}</span>
    </button>
    <button
      type="button"
      role="tab"
      class="tab-item"
      :class="{ 'tab-active': tab === 'inventory' }"
      :aria-selected="tab === 'inventory'"
      :tabindex="tab === 'inventory' ? 0 : -1"
      @click="tab = 'inventory'"
    >
      <q-icon name="mdi-bag-personal" size="13px" />
      <span>{{ t('game.characterSheet.tabInventory') }}</span>
    </button>
  </div>

  <!-- The player may not edit the sheet: say why it is read only -->
  <div v-if="sheetLocked && tab === 'sheet'" class="locked-notice" role="status">
    <q-icon name="mdi-lock-outline" size="14px" />
    {{ t('game.characterSheet.sheetLocked') }}
  </div>

  <q-scroll-area :class="scrollClass">
    <q-tab-panels v-model="tab" animated>
      <q-tab-panel v-if="gameSystemKey" name="sheet" class="q-pa-sm">
        <component
          :is="sheetComponent"
          v-if="sheetComponent"
          :character-id="character.id"
          :token-id="token?.id ?? null"
          :in-combat="inCombat"
          :target="target"
          :sheet-data="localSheetData"
          :can-edit="canEdit"
          :campaign-id="campaignId"
          :author-id="character.id"
          :compact="false"
          @updated="localSheetData = $event"
        />
      </q-tab-panel>

      <q-tab-panel name="inventory" class="q-pa-sm">
        <SheetInventory
          :inventory="inventory"
          :can-edit="canEditInventory"
          :can-give="canGive"
          @give-started="emit('give-started')"
        />
      </q-tab-panel>
    </q-tab-panels>
  </q-scroll-area>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue';
import { useI18n } from 'vue-i18n';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import type { CharacterLightDto, TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { CombatTarget } from 'src/game-systems/combatTypes';
import { tokenSheet } from 'src/game-systems/core/sheetAccess';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';
import { inventoryRef } from 'src/stores/inventory';
import SheetInventory from './SheetInventory.vue';

/** Sheet / inventory tabs, shared by the three display modes of CharacterSheetDialog. */
const props = defineProps<{
  character: CharacterDto | CharacterLightDto;
  token: TokenDto | null;
  gameSystemKey: string | null;
  campaignId: string | null;
  inCombat: boolean;
  target: CombatTarget | null;
  canEdit: boolean;
  /** The inventory follows its own rule: the owner always manages it. */
  canEditInventory: boolean;
  /** The owner is not allowed to edit the sheet (campaign setting): a notice says so. */
  sheetLocked: boolean;
  canGive: boolean;
  scrollClass: string;
  /** Shows only this part, without the inner tab bar (the page around has its own tabs). */
  fixedTab?: 'sheet' | 'inventory' | undefined;
  /** Tab shown first (the HUD's "Inventory" button opens on it). */
  startTab?: 'sheet' | 'inventory' | undefined;
}>();

const emit = defineEmits<{ 'give-started': [] }>();

const { t } = useI18n();

const tab = ref(props.fixedTab ?? props.startTab ?? (props.gameSystemKey ? 'sheet' : 'inventory'));
watch(() => props.fixedTab, (v) => { if (v) tab.value = v; });
// Left / right arrows move between the two tabs (WAI-ARIA tabs pattern).
function switchTab(e: KeyboardEvent) {
  const list = e.currentTarget as HTMLElement | null;
  tab.value = tab.value === 'sheet' ? 'inventory' : 'sheet';
  void nextTick(() => list?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus());
}

const sheetComponent = computed(() =>
  props.gameSystemKey ? gameSystemRegistry.get(props.gameSystemKey)?.sheetComponent : undefined,
);

// The token's own copy when the character is not linked, else the character sheet.
const shownSheet = () => (props.token ? tokenSheet(props.token) : props.character.sheetData);
const localSheetData = ref<string | null | undefined>(shownSheet());
watch(shownSheet, (val) => { localSheetData.value = val; });

// The token's own inventory when its character's tokens keep their own, else the character's.
const inventory = computed(() => inventoryRef(props.character, props.token));
</script>

<style scoped>
/* ═══ Tab bar ═══ */
.tab-bar {
  display: flex;
  flex-shrink: 0;
  border-bottom: 1px solid rgba(167, 139, 250, 0.10);
  background: rgba(0, 0, 0, 0.15);
}
.tab-item {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 9px 16px;
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: rgba(199, 210, 254, 0.70);
  cursor: pointer;
  border-bottom: 2px solid transparent;
  transition: color 150ms, border-color 150ms;
  user-select: none;
}
.tab-item:hover {
  color: rgba(165, 180, 252, 0.65);
}
.tab-active {
  color: #FBBF24 !important;
  border-bottom-color: #FBBF24;
}

/* ═══ Scroll areas ═══ */
.dialog-scroll {
  height: 60vh;
  max-height: 60vh;
}
.panel-scroll {
  flex: 1;
  min-height: 0;
}

/* ═══ Tab panels / list overrides ═══ */
:deep(.q-tab-panels) { background: transparent; }
:deep(.q-tab-panel) { background: transparent; }
:deep(.q-scrollarea__thumb) { background: rgba(99, 102, 241, 0.35); }

.tab-item {
  background: transparent;
  border-top: none;
  border-left: none;
  border-right: none;
  font-family: inherit;
}
.tab-item:focus-visible {
  outline: 2px solid #A5B4FC;
  outline-offset: -2px;
}
.locked-notice {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 8px 10px 0;
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid rgba(251, 191, 36, 0.35);
  background: rgba(120, 53, 15, 0.30);
  color: #FDE68A;
  font-size: 12px;
}
</style>
