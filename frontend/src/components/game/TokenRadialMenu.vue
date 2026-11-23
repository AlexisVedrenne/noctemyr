<template>
  <teleport to="body">
    <!-- Backdrop -->
    <div class="radial-backdrop" @click.stop="emit('close')" @contextmenu.prevent />

    <!-- Radial center -->
    <div class="radial-center" :style="centerStyle">
      <button
        v-for="(item, i) in menuItems"
        :key="item.key"
        class="radial-item"
        :class="{ disabled: item.disabled }"
        :style="itemStyle(i, menuItems.length)"
        type="button"
        :aria-label="item.label"
        @click.stop="onItemClick(item)"
      >
        <q-icon :name="item.icon" :color="item.color ?? 'white'" size="18px" />
        <q-tooltip anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ item.label }}</q-tooltip>
      </button>
    </div>

    <!-- Conditions sub-panel -->
    <div v-if="showConditions" class="conditions-panel" :style="conditionsPanelStyle">
      <div class="conditions-accent-bar" />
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
          <q-icon v-if="isActive(def.id)" name="check" color="positive" size="14px" class="q-ml-auto" />
        </button>
      </div>
    </div>
  </teleport>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount } from 'vue';
import { useI18n } from 'vue-i18n';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { ConditionDefinitionDto } from 'src/interfaces/api/map/conditionDefinitionDto';

const props = defineProps<{
  token: TokenDto;
  position: { x: number; y: number };
  isMJ: boolean;
  currentUserId: string | null;
  definitions: ConditionDefinitionDto[];
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'addCondition', tokenId: string, defId: string): void;
  (e: 'removeCondition', tokenId: string, conditionId: string): void;
  (e: 'deleteToken', tokenId: string): void;
  (e: 'openWardrobe', tokenId: string, position: { x: number; y: number }): void;
  (e: 'openSheet', tokenId: string): void;
}>();

const { t } = useI18n();

// Escape closes the conditions list first, then the menu.
function onKeydown(e: KeyboardEvent) {
  if (e.key !== 'Escape') return;
  e.preventDefault();
  e.stopPropagation();
  if (showConditions.value) showConditions.value = false;
  else emit('close');
}
onMounted(() => window.addEventListener('keydown', onKeydown, true));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown, true));

const RADIUS = 52;
const showConditions = ref(false);

const canManage = computed(
  () => props.isMJ || props.token.character?.owner?.id === props.currentUserId,
);

interface MenuItem {
  key: string;
  label: string;
  icon: string;
  color?: string;
  disabled?: boolean;
  action: () => void;
}

const hasWardrobe = computed(() => !!props.token.character?.wardrobeFolderId);

const menuItems = computed<MenuItem[]>(() => {
  const items: MenuItem[] = [];
  if (canManage.value) {
    items.push({
      key: 'sheet',
      label: t('game.radial.sheet'),
      icon: 'mdi-card-account-details-outline',
      action: () => { emit('openSheet', props.token.id); emit('close'); },
    });
    items.push({
      key: 'conditions',
      label: t('game.radial.conditions'),
      icon: 'mdi-shield-star',
      color: showConditions.value ? 'accent' : 'white',
      action: () => { showConditions.value = !showConditions.value; },
    });
    if (hasWardrobe.value) {
      items.push({
        key: 'wardrobe',
        label: t('game.radial.wardrobe'),
        icon: 'mdi-tshirt-crew',
        action: () => {
          emit('openWardrobe', props.token.id, props.position);
          emit('close');
        },
      });
    }
  }
  if (props.isMJ) {
    items.push({
      key: 'delete',
      label: t('game.radial.delete'),
      icon: 'mdi-delete',
      color: 'negative',
      action: () => { emit('deleteToken', props.token.id); emit('close'); },
    });
  }
  return items;
});

const centerStyle = computed(() => ({
  position: 'fixed' as const,
  left: props.position.x + 'px',
  top: props.position.y + 'px',
  zIndex: '9999',
  pointerEvents: 'none' as const,
}));

function itemStyle(index: number, total: number): Record<string, string> {
  const startAngle = -90;
  const spread = total === 1 ? 0 : 120;
  const step = total === 1 ? 0 : spread / (total - 1);
  const angle = startAngle - spread / 2 + step * index;
  const rad = (angle * Math.PI) / 180;
  const x = Math.round(Math.cos(rad) * RADIUS);
  const y = Math.round(Math.sin(rad) * RADIUS);
  return {
    transform: `translate(calc(${x}px - 50%), calc(${y}px - 50%))`,
  };
}

// Kept inside the window (a token near the right or bottom edge).
const conditionsPanelStyle = computed(() => ({
  position: 'fixed' as const,
  left: Math.max(8, Math.min(props.position.x + RADIUS + 12, window.innerWidth - 228)) + 'px',
  top: Math.max(56, Math.min(props.position.y - 80, window.innerHeight - 380)) + 'px',
  zIndex: '9999',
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

function onItemClick(item: MenuItem) {
  if (!item.disabled) item.action();
}
</script>

<style scoped>
.radial-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9998;
}

.radial-center {
  width: 0;
  height: 0;
}

/* Radial items — dark glass pill */
.radial-item {
  position: absolute;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: rgba(20, 17, 56, 0.88);
  border: 1px solid rgba(167, 139, 250, 0.35);
  box-shadow:
    0 4px 16px rgba(0, 0, 0, 0.45),
    0 0 0 1px rgba(255, 255, 255, 0.04),
    inset 0 1px 0 rgba(255, 255, 255, 0.07);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  pointer-events: all;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  transition: background 150ms, border-color 150ms, box-shadow 150ms;
}

.radial-item:hover {
  background: rgba(99, 102, 241, 0.25);
  border-color: rgba(167, 139, 250, 0.75);
  box-shadow:
    0 6px 20px rgba(99, 102, 241, 0.35),
    0 0 0 1px rgba(255, 255, 255, 0.06),
    inset 0 1px 0 rgba(255, 255, 255, 0.10);
}

.conditions-empty {
  padding: 8px 12px;
  font-size: 12px;
  color: #C7D2FE;
}

.radial-item.disabled {
  opacity: 0.35;
  cursor: default;
}

/* Conditions sub-panel — dark glass */
.conditions-panel {
  background: rgba(16, 14, 42, 0.92);
  backdrop-filter: blur(20px) saturate(1.4);
  -webkit-backdrop-filter: blur(20px) saturate(1.4);
  border: 1px solid rgba(167, 139, 250, 0.22);
  border-radius: 12px;
  box-shadow:
    0 16px 40px rgba(0, 0, 0, 0.50),
    0 0 0 1px rgba(255, 255, 255, 0.04),
    inset 0 1px 0 rgba(255, 255, 255, 0.06);
  min-width: 180px;
  max-height: 260px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.conditions-accent-bar {
  height: 2px;
  background: linear-gradient(90deg, #6366f1 0%, #a78bfa 55%, #f59e0b 100%);
  flex-shrink: 0;
}

.conditions-header {
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.10em;
  font-family: 'Inter', sans-serif;
  font-weight: 600;
  color: rgba(165, 180, 252, 0.50);
  padding: 8px 10px 4px;
  flex-shrink: 0;
}

.conditions-list {
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 4px 6px 8px;
  overflow-y: auto;
}

.condition-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 7px;
  background: transparent;
  border: none;
  cursor: pointer;
  width: 100%;
  text-align: left;
  color: rgba(165, 180, 252, 0.65);
  font-size: 12px;
  font-family: 'Inter', sans-serif;
  transition: background 120ms, color 120ms;
}

.condition-row:hover {
  background: rgba(99, 102, 241, 0.14);
  color: #eef2ff;
}

.condition-row.active {
  background: rgba(99, 102, 241, 0.22);
  color: #eef2ff;
  border: 1px solid rgba(167, 139, 250, 0.20);
}

.condition-label {
  flex: 1;
}
</style>
