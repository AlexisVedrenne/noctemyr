<template>
  <header class="sh-head" :class="{ 'sh-head--drag': draggable }" @mousedown="draggable && emit('drag', $event)">
    <div class="sh-portrait" :style="{ '--c': color || 'var(--sh-accent, #FDC800)' }" aria-hidden="true">
      <img v-if="portraitUrl" :src="portraitUrl" alt="" />
      <span v-else>{{ name.charAt(0).toUpperCase() }}</span>
    </div>
    <div class="sh-head-text">
      <h2 :id="titleId" class="sh-name">{{ name }}</h2>
      <p v-if="subtitle" class="sh-sub">{{ subtitle }}</p>
    </div>
    <q-btn
      v-if="closable"
      flat round dense icon="mdi-close" class="sh-close"
      :aria-label="t('common.close')"
      @mousedown.stop
      @click="emit('close')"
    />
  </header>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';

/**
 * Head of the sheet in its three modes (window, combat panel, mobile page): portrait ringed with the
 * player's colour, name, "type · player". `draggable` = the window is moved by this head.
 */
defineProps<{
  name: string;
  portraitUrl: string | null;
  subtitle?: string | null;
  color?: string | null;
  closable?: boolean;
  draggable?: boolean;
  titleId?: string;
}>();
const emit = defineEmits<{ close: []; drag: [e: MouseEvent] }>();
const { t } = useI18n();
</script>

<style scoped>
.sh-head {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 12px 12px 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}
.sh-head--drag { cursor: grab; user-select: none; }
.sh-head--drag:active { cursor: grabbing; }
.sh-portrait {
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  overflow: hidden;
  display: grid;
  place-items: center;
  background: #04080F;
  border: 2px solid var(--c);
  box-shadow: 0 0 0 3px #0A1630;
  font-family: 'New Rocker', Georgia, serif;
  font-size: 1.25rem;
  color: #F3F5FA;
}
.sh-portrait img { width: 100%; height: 100%; object-fit: cover; display: block; }
.sh-head-text { flex: 1; min-width: 0; }
.sh-name {
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: 'New Rocker', Georgia, serif;
  font-weight: 400;
  font-size: 1.375rem;
  line-height: 1.15;
  color: #F3F5FA;
}
.sh-sub {
  margin: 2px 0 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: 'IBM Plex Mono', ui-monospace, monospace;
  font-size: 0.75rem;
  letter-spacing: 0.04em;
  color: #AEB9D3;
}
.sh-close { color: #AEB9D3 !important; }
.sh-close:hover { color: #FDC800 !important; }
</style>
