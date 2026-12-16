<template>
  <teleport to="body">
    <!-- Backdrop -->
    <div class="radial-backdrop" @click.stop="emit('close')" @contextmenu.prevent />

    <!-- Actions around the token; the name of each shows on hover / focus -->
    <div class="sg-pop radial-center" role="menu" :aria-label="title" :style="centerStyle">
      <div class="radial-title" :style="{ transform: `translate(-50%, ${-radius - 52}px)` }">{{ title }}</div>
      <button
        v-for="(item, i) in menuItems"
        :key="item.key"
        :ref="(el) => { if (i === 0) firstItem = el as HTMLButtonElement | null; }"
        class="radial-item"
        :class="{ 'radial-item--danger': item.danger, 'radial-item--on': item.on }"
        :style="itemStyle(i, menuItems.length)"
        type="button"
        role="menuitem"
        :aria-label="item.label"
        :aria-expanded="item.key === 'conditions' ? showConditions : undefined"
        @click.stop="item.action()"
      >
        <q-icon :name="item.icon" size="18px" />
        <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ item.label }}</q-tooltip>
      </button>
    </div>

    <!-- Conditions (states) of the token -->
    <div v-if="showConditions" class="sg-pop conditions-panel" role="group" :aria-label="t('game.radial.conditions')" :style="conditionsPanelStyle">
      <div class="conditions-header">{{ t('game.radial.conditions') }}</div>
      <div class="conditions-list">
        <div v-if="!definitions.length" class="conditions-empty">{{ t('game.radial.noConditions') }}</div>
        <button
          v-for="def in definitions"
          :key="def.id"
          type="button"
          class="condition-row"
          :class="{ active: isActive(def.id) }"
          :aria-pressed="isActive(def.id)"
          @click.stop="toggleCondition(def.id)"
        >
          <q-icon :name="def.iconMdi" :style="{ color: def.color }" size="16px" />
          <span class="condition-label">{{ def.label }}</span>
          <q-icon v-if="isActive(def.id)" name="mdi-check" size="14px" class="condition-check" />
        </button>
      </div>
    </div>
  </teleport>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount, nextTick } from 'vue';
import { useI18n } from 'vue-i18n';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import { hasTorch } from 'src/composables/useTokenTorch';
import type { ConditionDefinitionDto } from 'src/interfaces/api/map/conditionDefinitionDto';

/**
 * Right click on a token: the same actions as the selected token's bar (sheet, inventory, states,
 * HP in combat, torch, wardrobe, remove), plus "Boss" and "Configure" for the GM.
 */
const props = defineProps<{
  token: TokenDto;
  position: { x: number; y: number };
  isMJ: boolean;
  currentUserId: string | null;
  definitions: ConditionDefinitionDto[];
  /** Token name as shown on the map ("Gobelin 2"). */
  label?: string;
  inCombat?: boolean;
  /** Opens the states list straight away (the token bar's "States"). */
  conditionsOnly?: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'addCondition', tokenId: string, defId: string): void;
  (e: 'removeCondition', tokenId: string, conditionId: string): void;
  (e: 'deleteToken', tokenId: string): void;
  (e: 'openWardrobe', tokenId: string, position: { x: number; y: number }): void;
  (e: 'openSheet', tokenId: string, tab: 'sheet' | 'inventory'): void;
  (e: 'openCombat', tokenId: string): void;
  (e: 'configure', tokenId: string): void;
  (e: 'toggleTorch', tokenId: string): void;
  (e: 'toggleBoss', tokenId: string): void;
}>();

const { t } = useI18n();
const title = computed(() => props.label || props.token.character?.name || '');

// Escape closes the conditions list first, then the menu.
function onKeydown(e: KeyboardEvent) {
  if (e.key !== 'Escape') return;
  e.preventDefault();
  e.stopPropagation();
  if (showConditions.value && !props.conditionsOnly) showConditions.value = false;
  else emit('close');
}
const firstItem = ref<HTMLButtonElement | null>(null);
onMounted(async () => {
  window.addEventListener('keydown', onKeydown, true);
  await nextTick();
  if (!props.conditionsOnly) firstItem.value?.focus();
});
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown, true));

const showConditions = ref(!!props.conditionsOnly);

const canManage = computed(
  () => props.isMJ || props.token.character?.owner?.id === props.currentUserId,
);

interface MenuItem {
  key: string;
  label: string;
  icon: string;
  danger?: boolean;
  on?: boolean;
  action: () => void;
}

const hasWardrobe = computed(() => !!props.token.character?.wardrobeFolderId);

const menuItems = computed<MenuItem[]>(() => {
  if (props.conditionsOnly) return [];
  const id = props.token.id;
  const items: MenuItem[] = [];
  if (canManage.value) {
    items.push(
      { key: 'sheet', label: t('game.tokenBar.sheet'), icon: 'mdi-card-account-details-outline', action: () => { emit('openSheet', id, 'sheet'); emit('close'); } },
      { key: 'inventory', label: t('game.tokenBar.inventory'), icon: 'mdi-bag-personal-outline', action: () => { emit('openSheet', id, 'inventory'); emit('close'); } },
      { key: 'conditions', label: t('game.tokenBar.conditions'), icon: 'mdi-shield-star-outline', on: showConditions.value, action: () => { showConditions.value = !showConditions.value; } },
    );
    if (props.inCombat) {
      items.push({ key: 'hp', label: t('game.tokenBar.hp'), icon: 'mdi-heart-half-full', action: () => { emit('openCombat', id); emit('close'); } });
    }
    if (hasTorch(props.token)) {
      const lit = !!props.token.character?.lightEnabled;
      items.push({ key: 'torch', label: t(lit ? 'game.tokenBar.torchOff' : 'game.tokenBar.torchOn'), icon: 'mdi-torch', on: lit, action: () => { emit('toggleTorch', id); emit('close'); } });
    }
    if (hasWardrobe.value) {
      items.push({ key: 'wardrobe', label: t('game.tokenBar.wardrobe'), icon: 'mdi-tshirt-crew-outline', action: () => { emit('openWardrobe', id, props.position); emit('close'); } });
    }
  }
  if (props.isMJ) {
    items.push(
      { key: 'boss', label: t(props.token.isBoss ? 'game.tokenBar.bossOff' : 'game.tokenBar.bossOn'), icon: 'mdi-crown-outline', on: !!props.token.isBoss, action: () => { emit('toggleBoss', id); emit('close'); } },
      { key: 'configure', label: t('game.tokenBar.configure'), icon: 'mdi-cog-outline', action: () => { emit('configure', id); emit('close'); } },
      { key: 'delete', label: t('game.tokenBar.remove'), icon: 'mdi-delete-outline', danger: true, action: () => { emit('deleteToken', id); emit('close'); } },
    );
  }
  return items;
});

// Around the top of the token: the ring grows with the number of actions, ~46 px of arc each.
const radius = computed(() => 60 + Math.max(0, menuItems.value.length - 4) * 4);
const centerStyle = computed(() => ({
  left: props.position.x + 'px',
  top: props.position.y + 'px',
}));

function itemStyle(index: number, total: number): Record<string, string> {
  const step = total <= 1 ? 0 : (46 / radius.value) * (180 / Math.PI);
  const angle = -90 - (step * (total - 1)) / 2 + step * index;
  const rad = (angle * Math.PI) / 180;
  const x = Math.round(Math.cos(rad) * radius.value);
  const y = Math.round(Math.sin(rad) * radius.value);
  return { '--x': `${x}px`, '--y': `${y}px`, '--i': String(index) };
}

// Kept inside the window (a token near the right or bottom edge).
const conditionsPanelStyle = computed(() => ({
  left: Math.max(8, Math.min(props.position.x + (props.conditionsOnly ? -110 : radius.value + 24), window.innerWidth - 236)) + 'px',
  // From the token bar (anchor 120 px above its button): the list ends just above the bar.
  top: Math.max(56, Math.min(props.position.y - (props.conditionsOnly ? 168 : 80), window.innerHeight - 300)) + 'px',
}));

function isActive(defId: string): boolean {
  return (props.token.conditions ?? []).some((c) => c.conditionDefinitionId === defId);
}

function toggleCondition(defId: string) {
  const existing = (props.token.conditions ?? []).find((c) => c.conditionDefinitionId === defId);
  if (existing) {
    emit('removeCondition', props.token.id, existing.id);
  } else {
    emit('addCondition', props.token.id, defId);
  }
}
</script>

<style scoped>
.radial-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9998;
}

.radial-center {
  position: fixed;
  z-index: 9999;
  width: 0;
  height: 0;
  pointer-events: none;
}

/* Token name above the ring */
.radial-title {
  position: absolute;
  left: 0;
  top: 0;
  padding: 2px 10px;
  white-space: nowrap;
  border-radius: 4px;
  background: var(--sg-surface);
  border: 1px solid var(--line);
  font-family: var(--font-display);
  font-size: 0.9375rem;
  color: var(--ink);
  animation: radial-fade var(--sg-in) var(--sg-ease) backwards;
}

/* Action: a round night button with a gold rim on hover, out from the token's centre */
.radial-item {
  position: absolute;
  left: 0;
  top: 0;
  width: 40px;
  height: 40px;
  margin: -20px 0 0 -20px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  border: 1px solid var(--line);
  background: var(--sg-surface);
  color: var(--ink);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.5);
  cursor: pointer;
  pointer-events: auto;
  transform: translate(var(--x), var(--y));
  transition: background 0.12s, color 0.12s, border-color 0.12s;
  animation: radial-out var(--sg-in) var(--sg-ease) backwards;
  animation-delay: calc(var(--i) * 18ms);
}
.radial-item:hover,
.radial-item:focus-visible {
  border-color: var(--gold);
  color: var(--gold);
  background: var(--sg-surface-2);
  outline: none;
}
.radial-item:focus-visible { box-shadow: var(--sg-focus); }
.radial-item--on { background: var(--gold); color: #111827; border-color: var(--gold); }
.radial-item--on:hover { background: var(--gold-hover); color: #111827; }
.radial-item--danger { color: var(--danger); }
.radial-item--danger:hover,
.radial-item--danger:focus-visible { color: var(--danger); border-color: var(--danger); }

@keyframes radial-out { from { opacity: 0; transform: translate(0, 0) scale(0.6); } }
@keyframes radial-fade { from { opacity: 0; } }

/* States list */
.conditions-panel {
  position: fixed;
  z-index: 9999;
  width: 220px;
  max-height: 280px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--sg-surface);
  border: 1px solid var(--line);
  border-radius: 8px;
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.55);
  color: var(--ink);
  font-family: var(--font-mono);
  animation: radial-fade var(--sg-in) var(--sg-ease) backwards;
}
.conditions-header {
  flex-shrink: 0;
  padding: 10px 12px 6px;
  font-size: 0.6875rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--ink-muted);
}
.conditions-empty {
  padding: 8px 12px 12px;
  font-size: 0.75rem;
  line-height: 1.5;
  color: var(--ink-muted);
}
.conditions-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 2px 6px 8px;
  overflow-y: auto;
}
.condition-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 7px 8px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--ink);
  font: inherit;
  font-size: 0.8125rem;
  text-align: left;
  cursor: pointer;
}
.condition-row:hover { background: rgba(255, 255, 255, 0.05); }
.condition-row:focus-visible { outline: none; box-shadow: inset 0 0 0 2px var(--gold); }
.condition-row.active { background: rgba(253, 200, 0, 0.1); }
.condition-label { flex: 1; }
.condition-check { color: var(--gold); }
</style>
