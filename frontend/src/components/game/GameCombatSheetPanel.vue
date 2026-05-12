<template>
  <q-dialog
    :model-value="modelValue"
    @update:model-value="emit('update:modelValue', $event)"
    position="left"
    seamless
    transition-show="slide-right"
    transition-hide="slide-left"
  >
    <q-card class="sheet-panel">
      <!-- Header -->
      <q-card-section class="panel-header q-pa-sm">
        <div class="row items-center no-wrap q-gutter-xs">
          <q-avatar size="36px" :color="avatarColor(characterName)">
            <img v-if="characterImageId" :src="`${apiBase}/media/file/${characterImageId}?thumbnail=true`" />
            <span v-else class="avatar-letter">{{ characterName.charAt(0).toUpperCase() }}</span>
          </q-avatar>
          <div class="col min-width-0">
            <div class="text-caption text-cream text-weight-bold ellipsis">{{ characterName }}</div>
            <div v-if="maxHp > 0" class="row items-center q-gutter-xs">
              <div class="hp-bar-track col">
                <div class="hp-bar-fill" :style="hpBarStyle" />
              </div>
              <span class="text-caption text-muted hp-label">{{ currentHp }}/{{ maxHp }}</span>
            </div>
          </div>
          <q-btn flat round dense size="xs" icon="close" color="grey-6" @click="emit('update:modelValue', false)" />
        </div>
      </q-card-section>

      <!-- Tour actif -->
      <div v-if="isMyTurn" class="turn-banner">
        <q-icon name="mdi-crown" size="14px" />
        <span>C'est votre tour !</span>
      </div>

      <!-- Target strip (combat only) -->
      <template v-if="inCombat">
        <div v-if="target" class="target-strip">
          <q-icon name="mdi-target" color="negative" size="14px" />
          <span class="col ellipsis text-caption text-cream">{{ target.name }}</span>
          <q-btn flat round dense size="xs" icon="close" color="grey-7"
            @click="combatStore.setTarget(null)" />
        </div>
        <div v-else class="target-empty">
          <q-icon name="mdi-target-variant" color="grey-8" size="13px" />
          <span class="text-caption text-muted">Aucune cible — panel combat</span>
        </div>
      </template>

      <!-- Sheet -->
      <q-scroll-area style="flex: 1; min-height: 0;">
        <SimpleJdrCharacterSheet
          v-if="gameSystemKey === 'simple-jdr'"
          :character-id="characterId"
          :in-combat="inCombat"
          :sheet-data="sheetData"
          :can-edit="canEdit"
          :campaign-id="campaignId ?? null"
          :author-id="authorId ?? null"
          @updated="emit('sheetUpdated', $event)"
        />
        <div v-else-if="!gameSystemKey" class="q-pa-md text-caption text-muted text-center">
          Aucun système de jeu configuré pour cette campagne.
        </div>
      </q-scroll-area>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { CombatStore } from 'src/stores/combat'
import { api } from 'src/boot/axios'
import { parseSheet } from 'src/game-systems/simple-jdr/types'
import SimpleJdrCharacterSheet from 'src/game-systems/simple-jdr/SimpleJdrCharacterSheet.vue'
import type { CombatTarget } from 'src/game-systems/combatTypes'

export type { CombatTarget }

const props = defineProps<{
  modelValue: boolean
  characterId: string
  characterName: string
  characterImageId?: string | null
  sheetData?: string | null
  gameSystemKey: string
  campaignId?: string | null
  authorId?: string | null
  canEdit: boolean
  inCombat?: boolean
  isMyTurn?: boolean
  target?: CombatTarget | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'sheetUpdated', sheetData: string): void
}>()

const combatStore = CombatStore()
const apiBase = api.defaults.baseURL

const parsedSheet = computed(() =>
  props.gameSystemKey === 'simple-jdr' ? parseSheet(props.sheetData) : null,
)

const currentHp = computed(() => parsedSheet.value?.pvCurrent ?? 0)
const maxHp = computed(() => parsedSheet.value?.pvMax ?? 0)

const hpBarStyle = computed(() => {
  const pct = maxHp.value > 0 ? Math.max(0, Math.min(1, currentHp.value / maxHp.value)) : 0
  const r = Math.round(179 - pct * (179 - 125))
  const g = Math.round(38 + pct * (166 - 38))
  const b = Math.round(30 + pct * (63 - 30))
  return { width: `${Math.round(pct * 100)}%`, background: `rgb(${r}, ${g}, ${b})` }
})

const AVATAR_COLORS = ['#b3261e', '#e55b13', '#d18a47', '#c9a227', '#7da63f', '#2d7a6e', '#4a6b9a', '#7b4fa6']
function avatarColor(name: string): string {
  return AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length] ?? '#e55b13'
}
</script>

<style scoped lang="scss">
.sheet-panel {
  width: 300px;
  max-width: 95vw;
  height: calc(100vh - 60px);
  display: flex;
  flex-direction: column;
  background: rgba(13, 9, 6, 0.97);
  border: 1px solid rgba(229, 91, 19, 0.2);
  border-radius: 0 8px 8px 0;
  overflow: hidden;
}

.panel-header {
  background: rgba(229, 91, 19, 0.08);
  border-bottom: 1px solid rgba(229, 91, 19, 0.15);
  flex-shrink: 0;
}

.turn-banner {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  background: rgba(201, 162, 39, 0.15);
  border-bottom: 1px solid rgba(201, 162, 39, 0.35);
  color: #f0c040;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  flex-shrink: 0;
}

.target-strip {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  background: rgba(239, 68, 68, 0.08);
  border-bottom: 1px solid rgba(239, 68, 68, 0.2);
  flex-shrink: 0;
}

.target-empty {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
  flex-shrink: 0;
}

.target-def {
  font-size: 0.65rem;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 8px;
  background: rgba(239, 68, 68, 0.15);
  border: 1px solid rgba(239, 68, 68, 0.3);
  color: #fca5a5;
  white-space: nowrap;
  flex-shrink: 0;
}

.hp-bar-track {
  height: 4px;
  background: rgba(255, 255, 255, 0.08);
  border-radius: 2px;
  overflow: hidden;
}

.hp-bar-fill {
  height: 100%;
  border-radius: 2px;
  transition: width 300ms ease;
}

.hp-label {
  font-size: 0.6rem;
  white-space: nowrap;
}

.text-cream { color: #f0e4d2; }
.text-muted { color: #9a8878; }
.ellipsis { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.min-width-0 { min-width: 0; }

.avatar-letter {
  font-size: 0.9rem;
  font-weight: 700;
  color: #f0e4d2;
}
</style>
