<template>
  <!-- Tabs of the companion, thumb side -->
  <nav class="cmp-tabs" role="tablist" :aria-label="t('game.companion.tabsLabel')">
    <button
      v-for="tb in tabs"
      :key="tb.name"
      type="button"
      role="tab"
      class="cmp-tab"
      :class="{ 'cmp-tab--on': modelValue === tb.name }"
      :aria-selected="modelValue === tb.name"
      @click="emit('update:modelValue', tb.name)"
    >
      <span class="cmp-tab-icon">
        <q-icon :name="tb.icon" size="22px" />
        <span v-if="tb.badge" class="cmp-badge">{{ tb.badge > 9 ? '9+' : tb.badge }}</span>
        <span v-else-if="tb.dot" class="cmp-dot" aria-hidden="true" />
      </span>
      <span class="cmp-tab-label">{{ tb.label }}</span>
    </button>
  </nav>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';

export interface CompanionTabItem {
  name: string;
  icon: string;
  label: string;
  /** Number shown on the tab (new messages, journal entries). */
  badge?: number;
  /** Red dot (a fight is on). */
  dot?: boolean;
}

defineProps<{ tabs: CompanionTabItem[]; modelValue: string }>();
const emit = defineEmits<{ 'update:modelValue': [name: string] }>();
const { t } = useI18n();
</script>

<style scoped lang="scss">
.cmp-tabs {
  display: flex;
  flex-shrink: 0;
  /* clear of the home bar and the rounded corners of the screen */
  height: calc(64px + max(6px, env(safe-area-inset-bottom, 0px)));
  padding: 0 max(8px, env(safe-area-inset-right, 0px)) max(6px, env(safe-area-inset-bottom, 0px)) max(8px, env(safe-area-inset-left, 0px));
  background: var(--night-1);
  border-top: 1px solid var(--line);
}
.cmp-tab {
  flex: 1;
  min-width: 44px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  border: 0;
  background: none;
  color: var(--ink-muted);
  font-family: inherit;
  /* six tabs on a 360 px phone: the labels shrink a little rather than be cut */
  font-size: clamp(0.625rem, 2.9vw, 0.75rem);
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  &:focus-visible { outline: none; box-shadow: inset var(--sg-focus); }
}
.cmp-tab--on { color: var(--gold); }
.cmp-tab-label { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cmp-tab-icon { position: relative; display: grid; place-items: center; }
.cmp-badge {
  position: absolute;
  top: -6px;
  right: -12px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: var(--gold);
  color: #111827;
  font-size: 0.6875rem;
  line-height: 18px;
  text-align: center;
}
.cmp-dot {
  position: absolute;
  top: -2px;
  right: -6px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--danger);
}
</style>
