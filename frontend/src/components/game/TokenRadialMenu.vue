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
        :title="item.label"
        @click.stop="onItemClick(item)"
      >
        <q-icon :name="item.icon" :color="item.color ?? 'white'" size="18px" />
      </button>
    </div>

    <!-- Conditions sub-panel -->
    <div v-if="showConditions" class="conditions-panel" :style="conditionsPanelStyle">
      <div class="conditions-header">Conditions</div>
      <div class="conditions-list">
        <button
          v-for="def in definitions"
          :key="def.id"
          class="condition-row"
          :class="{ active: isActive(def.id) }"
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
import { computed, ref } from 'vue';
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
}>();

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

const menuItems = computed<MenuItem[]>(() => {
  const items: MenuItem[] = [];
  if (canManage.value) {
    items.push({
      key: 'conditions',
      label: 'Conditions',
      icon: 'mdi-shield-star',
      color: showConditions.value ? 'accent' : 'white',
      action: () => { showConditions.value = !showConditions.value; },
    });
  }
  if (props.isMJ) {
    items.push({
      key: 'delete',
      label: 'Supprimer',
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

const conditionsPanelStyle = computed(() => ({
  position: 'fixed' as const,
  left: (props.position.x + RADIUS + 12) + 'px',
  top: (props.position.y - 80) + 'px',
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
.radial-item {
  position: absolute;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: rgba(30, 20, 50, 0.92);
  border: 1px solid rgba(139, 92, 246, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  pointer-events: all;
  transition: background 0.15s, transform 0.15s;
}
.radial-item:hover {
  background: rgba(60, 40, 100, 0.95);
  border-color: rgba(139, 92, 246, 0.9);
  transform: calc(var(--tx, 0px) - 50%) calc(var(--ty, 0px) - 50%) scale(1.15);
}
.radial-item.disabled {
  opacity: 0.4;
  cursor: default;
}

/* Conditions panel */
.conditions-panel {
  background: rgba(20, 14, 40, 0.96);
  border: 1px solid rgba(139, 92, 246, 0.4);
  border-radius: 8px;
  padding: 8px;
  min-width: 170px;
  max-height: 260px;
  overflow-y: auto;
}
.conditions-header {
  font-size: 0.7rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #9e8fc0;
  margin-bottom: 6px;
  padding-left: 2px;
}
.conditions-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.condition-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 6px;
  border-radius: 5px;
  background: transparent;
  border: none;
  cursor: pointer;
  width: 100%;
  text-align: left;
  color: #ccc;
  font-size: 0.82rem;
  transition: background 0.12s;
}
.condition-row:hover { background: rgba(139, 92, 246, 0.15); }
.condition-row.active { background: rgba(139, 92, 246, 0.2); color: #fff; }
.condition-label { flex: 1; }
</style>
