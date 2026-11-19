<template>
  <div v-if="gameSystemKey" class="tab-bar">
    <div class="tab-item" :class="{ 'tab-active': tab === 'sheet' }" @click="tab = 'sheet'">
      <q-icon name="mdi-dice-d20" size="13px" />
      <span>{{ t('game.characterSheet.tabSheet') }}</span>
    </div>
    <div class="tab-item" :class="{ 'tab-active': tab === 'inventory' }" @click="tab = 'inventory'">
      <q-icon name="mdi-bag-personal" size="13px" />
      <span>{{ t('game.characterSheet.tabInventory') }}</span>
    </div>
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
          :character-id="character.id"
          :can-edit="canEdit"
          :can-give="canGive"
          @give-started="emit('give-started')"
        />
      </q-tab-panel>
    </q-tab-panels>
  </q-scroll-area>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import type { CharacterLightDto, TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { CombatTarget } from 'src/game-systems/combatTypes';
import { tokenSheet } from 'src/game-systems/core/sheetAccess';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';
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
  canGive: boolean;
  scrollClass: string;
}>();
const emit = defineEmits<{ 'give-started': [] }>();

const { t } = useI18n();
const tab = ref(props.gameSystemKey ? 'sheet' : 'inventory');

const sheetComponent = computed(() =>
  props.gameSystemKey ? gameSystemRegistry.get(props.gameSystemKey)?.sheetComponent : undefined,
);

// The token's own copy when the character is not linked, else the character sheet.
const shownSheet = () => (props.token ? tokenSheet(props.token) : props.character.sheetData);
const localSheetData = ref<string | null | undefined>(shownSheet());
watch(shownSheet, (val) => { localSheetData.value = val; });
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
  color: rgba(165, 180, 252, 0.35);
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
</style>
