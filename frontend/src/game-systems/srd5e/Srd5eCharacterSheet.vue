<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import type { SheetComponentProps, SheetComponentEmits } from '../core/ISheetComponentProps'
import { useReducedMotion } from 'src/composables/ui/useReducedMotion'
import Srd5eFeatures from './Srd5eFeatures.vue'
import Srd5eWizard from './Srd5eWizard.vue'
import Srd5eLevelUp from './Srd5eLevelUp.vue'
import Srd5eStatBlock from './Srd5eStatBlock.vue'
import SheetAbilities from './sheet/SheetAbilities.vue'
import SheetAttacks from './sheet/SheetAttacks.vue'
import SheetBanner from './sheet/SheetBanner.vue'
import SheetBelongings from './sheet/SheetBelongings.vue'
import SheetCompact from './sheet/SheetCompact.vue'
import SheetEndurance from './sheet/SheetEndurance.vue'
import SheetEquipment from './sheet/SheetEquipment.vue'
import SheetIdentityDialog from './sheet/SheetIdentityDialog.vue'
import SheetOtherFeatures from './sheet/SheetOtherFeatures.vue'
import SheetRollMode from './sheet/SheetRollMode.vue'
import SheetSeals from './sheet/SheetSeals.vue'
import SheetSpellcasting from './sheet/SheetSpellcasting.vue'
import SheetVitals from './sheet/SheetVitals.vue'
import SheetWeapons from './sheet/SheetWeapons.vue'
import { provideSheet, type SheetTab } from './sheet/sheetContext'

/** The 5E sheet: compact line, stat block of a creature, or the parchment sheet (its parts are in `sheet/`). */
const props = defineProps<SheetComponentProps>()
const emit = defineEmits<SheetComponentEmits>()

const { st, isMJ, s, canRoll, tab, patch, rollMode, send, rollD20 } = provideSheet(props, emit)
const { reduced } = useReducedMotion()

watch(s, (v) => {
  emit('summary', { resources: [{ key: 'hp', current: v.pvCurrent, max: v.pvMax, color: 'hp' }] })
}, { immediate: true })

const TABS: { key: SheetTab; icon: string }[] = [
  { key: 'main', icon: 'mdi-dice-d20-outline' },
  { key: 'combat', icon: 'mdi-sword-cross' },
  { key: 'spells', icon: 'mdi-auto-fix' },
  { key: 'features', icon: 'mdi-script-text-outline' },
]

const identityOpen = ref(false)
const wizardOpen = ref(false)
const levelUpOpen = ref(false)
/** A character never saved opens the guided creation for its player (the GM's creatures don't: button in the banner). */
onMounted(() => { if (props.canEdit && !props.compact && !props.sheetData && !isMJ.value) wizardOpen.value = true })
</script>

<template>
  <!-- ═══ Compact: HP and AC (token bar, lists) ═══ -->
  <SheetCompact v-if="compact" />

  <!-- ═══ An SRD creature: its stat block ═══ -->
  <div v-else-if="s.monster" class="dnd-sheet p5 p5-creature">
    <Srd5eStatBlock :creature="s.monster" :sheet="s" :can-edit="canEdit" :can-roll="canRoll" :patch="patch" :send="send" :roll-d20="rollD20" />
  </div>

  <!-- ═══ The parchment sheet ═══ -->
  <div v-else class="dnd-sheet p5" :class="{ down: s.pvCurrent === 0, still: reduced, [`mode-${rollMode}`]: true }">
    <svg v-for="c in ['tl', 'tr', 'bl', 'br']" :key="c" class="p5-corner" :class="c" viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true">
      <path d="M2 20 V6 Q2 2 6 2 H20" /><path d="M6 14 Q6 6 14 6" /><circle cx="6" cy="6" r="1.6" fill="currentColor" />
    </svg>

    <SheetBanner @identity="identityOpen = true" @level-up="levelUpOpen = true" @guided="wizardOpen = true" />
    <SheetRollMode v-if="canRoll" />
    <SheetVitals />
    <SheetSeals />
    <SheetEndurance />

    <!-- Tabs: icons, the name of the open one -->
    <div class="p5-tabs" role="tablist">
      <button v-for="tb in TABS" :key="tb.key" type="button" role="tab" :class="{ on: tab === tb.key }" :aria-selected="tab === tb.key"
        :aria-label="st(`tabs.${tb.key}`)" :title="st(`tabs.${tb.key}`)" @click="tab = tb.key">
        <q-icon :name="tb.icon" /><span class="p5-tab-lbl">{{ st(`tabs.${tb.key}`) }}</span>
      </button>
    </div>

    <div v-show="tab === 'main'" class="p5-panel" role="tabpanel">
      <SheetAbilities />
    </div>
    <div v-show="tab === 'combat'" class="p5-panel" role="tabpanel">
      <SheetEquipment />
      <SheetWeapons />
      <SheetAttacks />
    </div>
    <div v-show="tab === 'spells'" class="p5-panel" role="tabpanel">
      <SheetSpellcasting />
    </div>
    <div v-show="tab === 'features'" class="p5-panel" role="tabpanel">
      <Srd5eFeatures :sheet="s" :can-edit="canEdit" :can-roll="canRoll" :patch="patch" :send="send" />
      <div class="p5-split">
        <SheetOtherFeatures />
        <SheetBelongings />
      </div>
    </div>

    <Srd5eWizard v-if="canEdit" v-model="wizardOpen" :sheet="s" :character-id="characterId" :token-id="tokenId" :can-roll="canRoll" :patch="patch" :send="send" />
    <Srd5eLevelUp v-if="canEdit" v-model="levelUpOpen" :sheet="s" :can-roll="canRoll" :patch="patch" :send="send" />
    <SheetIdentityDialog v-model="identityOpen" />
  </div>
</template>

<style scoped src="./sheet/sheet.css"></style>

<style scoped>
/* ═══ The parchment sheet ═══
   Its own colours (a theme for the game systems will add a night variant: same variables). */
.p5 {
  --paper: #efe0bd;
  --paper-2: #e6d3a8;
  --ink: #2a1c10;
  --ink-2: #5e4630;
  --ink-3: #8a7358;
  --line: rgba(74, 46, 20, 0.28);
  --crimson: #8e1f1f;
  --crimson-ink: #fff3e0;
  --gold: #a87a1f;
  --gold-hi: #d8a93b;
  --good: #2f6b34;
  --bad: #a3261d;
  --temp: #2f5f93;
  --frame: #3a2414;
  --seal: #f6ead0;
  --q-primary: #8e1f1f;
  position: relative;
  color: var(--ink);
  font: 14px/1.35 Inter, system-ui, sans-serif;
  background:
    radial-gradient(ellipse at 50% 0%, rgba(255, 255, 255, 0.35), transparent 60%),
    radial-gradient(ellipse at 100% 100%, rgba(120, 80, 30, 0.18), transparent 50%),
    radial-gradient(ellipse at 0% 100%, rgba(120, 80, 30, 0.14), transparent 45%),
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .35 0 0 0 0 .22 0 0 0 0 .08 0 0 0 .09 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E"),
    var(--paper);
  border-radius: 10px;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.25), inset 0 0 40px rgba(110, 70, 25, 0.35), 0 0 0 3px var(--frame), 0 0 0 4px var(--gold);
  margin: 4px;
  padding: 14px 14px 18px;
}
.p5-tabs button { font-family: 'New Rocker', Georgia, serif; font-weight: 400; }
/* Signs drawn by the Signed functional component (no scope attribute on its elements: :deep) */
.p5 :deep(.p5-sign) { font-family: Inter, sans-serif; font-weight: 600; font-size: 0.62em; vertical-align: 0.18em; margin-right: 1px; }
.p5-corner { position: absolute; width: 34px; height: 34px; color: var(--gold); opacity: 0.8; pointer-events: none; }
.p5-corner.tl { top: 4px; left: 4px; }
.p5-corner.tr { top: 4px; right: 4px; transform: scaleX(-1); }
.p5-corner.bl { bottom: 4px; left: 4px; transform: scaleY(-1); }
.p5-corner.br { bottom: 4px; right: 4px; transform: scale(-1); }
.p5-tabs { display: flex; gap: 2px; margin-top: 16px; border-bottom: 2px solid var(--line); }
.p5-tabs button { flex: 1; border: 0; background: none; padding: 8px 4px 7px; cursor: pointer; font-size: 0.92rem; color: var(--ink-3); display: inline-flex; flex-direction: column; align-items: center; gap: 2px; position: relative; }
.p5-tabs button .q-icon { font-size: 18px; }
.p5-tabs button:hover { color: var(--ink-2); }
.p5-tabs button.on { color: var(--crimson); }
.p5-tabs button.on::after { content: ''; position: absolute; left: 15%; right: 15%; bottom: -2px; height: 2px; background: currentColor; }
.p5-panel { padding-top: 12px; }
/* ── Widths: the sheet adapts to its own width (window, combat panel, phone) ── */
@container sheet (min-width: 760px) {
  .p5-split { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
}
/* Combat panel and phone: icons instead of words (full name in the tooltip and for screen readers) */
@container sheet (max-width: 420px) {
  .p5 { padding: 12px 10px 14px; margin: 3px; }
  .p5-tabs { margin-top: 12px; }
  .p5-tabs button { flex-direction: row; justify-content: center; gap: 5px; padding: 8px 2px; }
  .p5-tabs button .q-icon { font-size: 20px; }
  .p5-tab-lbl { display: none; font-size: 0.85rem; }
  .p5-tabs button.on { flex: 2.2; }
  .p5-tabs button.on .p5-tab-lbl { display: inline; }
}
</style>
