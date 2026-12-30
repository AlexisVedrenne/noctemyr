<template>
  <div class="sheet-skin" :style="themeVars" @contextmenu="pinMenu?.onContextMenu($event)">
    <SheetPinMenu ref="pinMenu" :character-id="character.id" />
    <div v-if="(gameSystemKey || notesOn) && !fixedTab" class="sh-tabs" role="tablist" @keydown.left.prevent="switchTab(-1, $event)" @keydown.right.prevent="switchTab(1, $event)">
      <button
        v-if="gameSystemKey"
        type="button"
        role="tab"
        class="sh-tab"
        :class="{ 'sh-tab--active': tab === 'sheet' }"
        :aria-selected="tab === 'sheet'"
        :tabindex="tab === 'sheet' ? 0 : -1"
        @click="tab = 'sheet'"
      >
        <q-icon name="mdi-card-account-details-outline" size="16px" />
        <span>{{ t('game.characterSheet.tabSheet') }}</span>
      </button>
      <button
        type="button"
        role="tab"
        class="sh-tab"
        :class="{ 'sh-tab--active': tab === 'inventory' }"
        :aria-selected="tab === 'inventory'"
        :tabindex="tab === 'inventory' ? 0 : -1"
        @click="tab = 'inventory'"
      >
        <q-icon name="mdi-bag-personal-outline" size="16px" />
        <span>{{ t('game.characterSheet.tabInventory') }}</span>
        <span v-if="itemCount" class="sh-tab-count">{{ itemCount }}</span>
      </button>
      <button
        v-if="notesOn"
        type="button"
        role="tab"
        class="sh-tab"
        :class="{ 'sh-tab--active': tab === 'notes' }"
        :aria-selected="tab === 'notes'"
        :tabindex="tab === 'notes' ? 0 : -1"
        @click="tab = 'notes'"
      >
        <q-icon name="mdi-notebook-outline" size="16px" />
        <span>{{ t('game.characterSheet.tabNotes') }}</span>
        <span v-if="noteCount" class="sh-tab-count">{{ noteCount }}</span>
      </button>
    </div>

    <!-- The player may not edit the sheet: say why it is read only -->
    <div v-if="sheetLocked && tab === 'sheet'" class="sh-locked" role="status">
      <q-icon name="mdi-lock-outline" size="14px" />
      {{ t('game.characterSheet.sheetLocked') }}
    </div>

    <q-scroll-area :class="scrollClass">
      <q-tab-panels v-model="tab" animated>
        <q-tab-panel v-if="gameSystemKey" name="sheet" class="sh-panel">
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

        <q-tab-panel name="inventory" class="sh-panel">
          <SheetInventory
            :inventory="inventory"
            :can-edit="canEditInventory"
            :can-give="canGive"
            @give-started="emit('give-started')"
          />
        </q-tab-panel>

        <q-tab-panel v-if="notesOn" name="notes" class="sh-panel">
          <SheetNotes :character-id="character.id" :campaign-id="notesCampaignId!" :can-write="canEditInventory" />
        </q-tab-panel>
      </q-tab-panels>
    </q-scroll-area>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick } from 'vue';
import { useI18n } from 'vue-i18n';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import type { CharacterLightDto, TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { CombatTarget } from 'src/game-systems/combatTypes';
import { tokenSheet } from 'src/game-systems/core/sheetAccess';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';
import { InventoryStore, inventoryKey, inventoryRef } from 'src/stores/inventory';
import { sheetThemeVars } from 'src/game-systems/core/sheetTheme';
import SheetInventory from './SheetInventory.vue';
import SheetNotes from './SheetNotes.vue';
import SheetPinMenu from 'src/components/game/quick/SheetPinMenu.vue';
import { CharacterNoteStore, noteKey } from 'src/stores/characterNote';
import { campaignParams } from 'src/utils/campaignContext';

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
  startTab?: 'sheet' | 'inventory' | 'notes' | undefined;
}>();

const emit = defineEmits<{ 'give-started': [] }>();

const { t } = useI18n();
const pinMenu = ref<InstanceType<typeof SheetPinMenu> | null>(null);

type SheetTab = 'sheet' | 'inventory' | 'notes';
// Notes live in a campaign: the game's (campaign of the action, as the inventory), never the
// character's origin. Shown in the game only (not on the Characters page, which has its own tabs).
const notesCampaignId = computed(() => campaignParams(props.character.id)?.campaignId ?? null);
const notesOn = computed(() => !!notesCampaignId.value && !props.fixedTab);
const tab = ref<SheetTab>(props.fixedTab ?? props.startTab ?? (props.gameSystemKey ? 'sheet' : 'inventory'));
watch(() => props.fixedTab, (v) => { if (v) tab.value = v; });
const tabs = computed<SheetTab[]>(() => [
  ...(props.gameSystemKey ? ['sheet' as const] : []),
  'inventory',
  ...(notesOn.value ? ['notes' as const] : []),
]);
// Left / right arrows move between the tabs (WAI-ARIA tabs pattern).
function switchTab(step: number, e: KeyboardEvent) {
  const list = e.currentTarget as HTMLElement | null;
  const i = tabs.value.indexOf(tab.value);
  tab.value = tabs.value[(i + step + tabs.value.length) % tabs.value.length]!;
  void nextTick(() => list?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus());
}

const system = computed(() => (props.gameSystemKey ? gameSystemRegistry.get(props.gameSystemKey) : undefined));
const sheetComponent = computed(() => system.value?.sheetComponent);
// The sheet's look: "Le Seuil" night and gold, or the system's own theme (sheetTheme.ts).
const themeVars = computed(() => sheetThemeVars(system.value?.theme));

// The token's own copy when the character is not linked, else the character sheet.
const shownSheet = () => (props.token ? tokenSheet(props.token) : props.character.sheetData);
const localSheetData = ref<string | null | undefined>(shownSheet());
watch(shownSheet, (val) => { localSheetData.value = val; });

// The token's own inventory when its character's tokens keep their own, else the character's.
const inventory = computed(() => inventoryRef(props.character, props.token));
// Number of objects on the Inventory tab, once the inventory has been loaded.
const inventoryStore = InventoryStore();
const itemCount = computed(() => inventoryStore.items[inventoryKey(inventory.value)]?.length ?? 0);
// Number of notes on the Notes tab, once they have been loaded (opening the tab loads them).
const noteStore = CharacterNoteStore();
const noteCount = computed(() => (notesCampaignId.value ? noteStore.byKey[noteKey(props.character.id, notesCampaignId.value)]?.length ?? 0 : 0));
</script>

<style scoped>
/* Wrapper of the sheet: its theme variables (--sh-*), a flex column for the three display modes. */
.sheet-skin {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  color: var(--sh-ink);
  font-family: var(--sh-font);
}

/* Tabs: as the "Le Seuil" windows, gold underline on the active one */
.sh-tabs {
  display: flex;
  flex-shrink: 0;
  gap: 4px;
  padding: 0 12px;
  border-bottom: 1px solid var(--sh-line);
}
.sh-tab {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--sh-ink-muted);
  font-family: var(--sh-title-font);
  font-size: 1rem;
  cursor: pointer;
  transition: color 0.12s, border-color 0.12s;
}
.sh-tab:hover { color: var(--sh-ink); }
.sh-tab--active { color: var(--sh-accent); border-bottom-color: var(--sh-accent); }
.sh-tab:focus-visible { outline: 2px solid var(--sh-accent); outline-offset: -2px; }
.sh-tab-count {
  min-width: 20px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--sh-surface-raised);
  font-family: var(--sh-font);
  font-size: 0.6875rem;
  line-height: 18px;
  text-align: center;
  color: var(--sh-ink-muted);
}

.sh-locked {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 10px 12px 0;
  padding: 8px 12px;
  border-radius: 4px;
  border: 1px solid rgba(251, 191, 36, 0.35);
  background: rgba(251, 191, 36, 0.08);
  color: #FDE68A;
  font-size: 0.75rem;
}

/* Scroll areas */
.dialog-scroll { height: 60vh; max-height: 60vh; }
.panel-scroll { flex: 1; min-height: 0; }
/* Never sideways: the content takes the width of the area (Quasar sizes it to its content),
   and the sheets lay themselves out by that width (@container sheet, narrow on a phone). */
.sheet-skin :deep(.q-scrollarea__content) { width: 100%; }
.sh-panel { padding: 10px 12px 16px; container: sheet / inline-size; }
/* A finger on a narrow sheet: the small round − / + / × of the sheets become 40 px targets
   (Quasar's `size` is an inline font-size, hence !important). Mouse and wide sheets unchanged. */
@media (pointer: coarse) {
  @container sheet (max-width: 440px) {
    .sheet-skin :deep(.q-btn--round.q-btn--dense) { min-width: 40px; min-height: 40px; font-size: 11px !important; }
  }
}

:deep(.q-tab-panels), :deep(.q-tab-panel) { background: transparent; color: inherit; }
/* Badges inside a section title keep the text font, not the title one */
.sheet-skin :deep(.q-badge) { font-family: var(--sh-font); }
:deep(.q-scrollarea__thumb) { background: var(--sh-accent); opacity: 0.3; }
</style>
