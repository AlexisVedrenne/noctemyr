<template>
  <aside class="sg-sidebar" :class="{ 'sg-sidebar--open': !!activePanel }" @keydown.esc="onEscape">
    <!-- Fixed tab rail: every panel keeps its place -->
    <div
      ref="railRef"
      class="sg-rail sg-surface"
      role="tablist"
      aria-orientation="vertical"
      :aria-label="t('game.sidebar.tabsLabel')"
      @keydown="onRailKey"
    >
      <button
        v-for="tab in tabs"
        :key="tab.name"
        type="button"
        role="tab"
        class="sg-tab"
        :aria-selected="activePanel === tab.name"
        :aria-controls="activePanel === tab.name ? panelId : undefined"
        :aria-label="tab.label"
        :tabindex="tabIndexOf(tab.name)"
        @click="emit('select', tab.name)"
      >
        <q-icon :name="tab.icon" size="22px" />
        <span v-if="tab.name === 'chat' && chatBadge > 0" class="sg-tab-badge" aria-hidden="true">{{ chatBadge > 9 ? '9+' : chatBadge }}</span>
        <q-tooltip class="sg-pop" anchor="center left" self="center right" :offset="[8, 0]">{{ tab.label }}</q-tooltip>
      </button>
      <span class="sg-rail-grow" />
      <button
        v-if="activePanel"
        type="button"
        class="sg-tab"
        :aria-label="t('game.sidebar.collapse')"
        @click="emit('close')"
      >
        <q-icon name="mdi-chevron-double-right" size="22px" />
        <q-tooltip class="sg-pop" anchor="center left" self="center right" :offset="[8, 0]">{{ t('game.sidebar.collapse') }}</q-tooltip>
      </button>
    </div>

    <!-- The open panel: same frame for every menu -->
    <section
      v-if="activePanel"
      :id="panelId"
      class="sg-panel sg-surface sg-surface--gold"
      role="tabpanel"
      :aria-labelledby="`${panelId}-title`"
    >
      <header class="sg-panel-head">
        <q-icon :name="current?.icon" size="22px" class="sg-panel-icon" />
        <h2 :id="`${panelId}-title`" class="sg-panel-title">{{ current?.label }}</h2>
        <button type="button" class="sg-btn sg-btn--sm" :aria-label="t('common.close')" @click="emit('close')">
          <q-icon name="mdi-close" size="20px" />
        </button>
      </header>
      <div class="sg-panel-body">
        <GameFloatingChat v-if="activePanel === 'chat'" open embedded :isMJ="isMJ" />
        <GameScenesPanel v-else-if="activePanel === 'scenes'" />
        <GameActorsPanel v-else-if="activePanel === 'actors'" />
        <GamePinsPanel
          v-else-if="activePanel === 'pins'"
          :stageId="stageId"
          :isMJ="isMJ"
          @startPlacingPin="emit('startPlacingPin')"
        />
        <GameJournalPanel v-else-if="activePanel === 'journal'" :isMJ="isMJ" />
        <GameCombatPanel v-else-if="activePanel === 'combat'" :isMJ="isMJ" :stageId="stageId || null" />
        <GameEncounterPanel
          v-else-if="activePanel === 'encounter'"
          :stageId="stageId || null"
          @startSpawning="emit('startSpawning', $event)"
        />
        <GamePlaylistPanel v-else-if="activePanel === 'playlist'" :isMJ="isMJ" />
      </div>
    </section>
  </aside>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import GameFloatingChat from 'src/components/game/GameFloatingChat.vue';
import GameScenesPanel from 'src/components/game/GameScenesPanel.vue';
import GameActorsPanel from 'src/components/game/GameActorsPanel.vue';
import GamePinsPanel from 'src/components/game/GamePinsPanel.vue';
import GameJournalPanel from 'src/components/game/GameJournalPanel.vue';
import GameCombatPanel from 'src/components/game/GameCombatPanel.vue';
import GameEncounterPanel from 'src/components/game/GameEncounterPanel.vue';
import GamePlaylistPanel from 'src/components/game/GamePlaylistPanel.vue';

export type SidebarPanel = 'chat' | 'scenes' | 'actors' | 'pins' | 'journal' | 'combat' | 'encounter' | 'playlist';

/**
 * Right side of the game HUD (maquette partie-v2): a fixed rail of tabs and,
 * when one is chosen, its panel. The chat is one of the tabs.
 */
const props = defineProps<{
  activePanel: SidebarPanel | null;
  isMJ: boolean;
  stageId: string;
  /** Unread chat messages (notifications shown while the chat is closed). */
  chatBadge: number;
}>();

const emit = defineEmits<{
  select: [panel: SidebarPanel];
  close: [];
  startPlacingPin: [];
  startSpawning: [templateId: string];
}>();

const { t } = useI18n();
const panelId = `sg-panel-${Math.random().toString(36).slice(2, 8)}`;
const railRef = ref<HTMLElement | null>(null);

const tabs = computed(() => [
  { name: 'chat' as const, icon: 'mdi-forum-outline', label: t('game.toolbar.chat') },
  { name: 'actors' as const, icon: 'mdi-account-group-outline', label: t('game.panel.actors') },
  { name: 'combat' as const, icon: 'mdi-sword-cross', label: t('game.panel.combat') },
  { name: 'journal' as const, icon: 'mdi-book-open-page-variant-outline', label: t('game.panel.journal') },
  { name: 'pins' as const, icon: 'mdi-map-marker-outline', label: t('game.panel.pins') },
  ...(props.isMJ
    ? [
        { name: 'scenes' as const, icon: 'mdi-layers-outline', label: t('game.panel.scenes') },
        { name: 'encounter' as const, icon: 'mdi-shield-sword-outline', label: t('game.panel.encounter') },
      ]
    : []),
  // Players only set their volumes there: "Sound"; the GM manages the music.
  { name: 'playlist' as const, icon: 'mdi-music-note-outline', label: props.isMJ ? t('game.panel.playlist') : t('game.panel.sound') },
]);
const current = computed(() => tabs.value.find((x) => x.name === props.activePanel));

// One tab stop for the whole rail (the open one, else the first); arrows move between tabs.
function tabIndexOf(name: SidebarPanel) {
  const focusable = props.activePanel ?? tabs.value[0]?.name;
  return name === focusable ? 0 : -1;
}
function onRailKey(e: KeyboardEvent) {
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
  const buttons = [...(railRef.value?.querySelectorAll<HTMLButtonElement>('[role="tab"]') ?? [])];
  const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
  if (i < 0) return;
  e.preventDefault();
  const next = e.key === 'Home' ? 0 : e.key === 'End' ? buttons.length - 1
    : (i + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
  buttons[next]?.focus();
}

// Escape inside the sidebar closes the panel (unless a menu or a window has it).
function onEscape(e: KeyboardEvent) {
  if (!props.activePanel || document.querySelector('.q-menu, .q-dialog--modal')) return;
  e.stopPropagation();
  emit('close');
  void nextTick(() => railRef.value?.querySelector<HTMLButtonElement>('[role="tab"]')?.focus());
}
</script>

<style scoped>
.sg-sidebar {
  position: absolute;
  top: var(--sg-gap);
  right: var(--sg-gap);
  bottom: var(--sg-gap);
  z-index: 1100;
  display: flex;
  flex-direction: row-reverse;
  gap: 8px;
  pointer-events: none;
}
.sg-sidebar > * { pointer-events: auto; }

.sg-rail {
  width: 52px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 6px 0;
}
.sg-rail-grow { flex: 1; }
.sg-tab {
  position: relative;
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--ink-muted);
  cursor: pointer;
  transition: background 0.12s, color 0.12s;
}
.sg-tab:hover { background: var(--night-2); color: var(--ink); }
.sg-tab:focus-visible { outline: none; box-shadow: var(--sg-focus); }
.sg-tab[aria-selected='true'] { background: var(--night-2); color: var(--gold); box-shadow: inset -2px 0 0 var(--gold); }
.sg-tab-badge {
  position: absolute;
  top: 3px;
  right: 3px;
  min-width: 15px;
  height: 15px;
  padding: 0 3px;
  border-radius: 99px;
  background: var(--gold);
  color: #111827;
  font: 600 0.5625rem/15px var(--font-mono);
  text-align: center;
}

.sg-panel {
  width: 372px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.sg-panel-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 8px 10px 16px;
  border-bottom: 1px solid var(--line-soft);
  flex-shrink: 0;
}
.sg-panel-icon { color: var(--gold); }
.sg-panel-title {
  flex: 1;
  margin: 0;
  font-family: var(--font-display);
  font-weight: 400;
  font-size: 1.4rem;
  line-height: 1.1;
  color: var(--ink);
}
.sg-panel-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
/* The menus inside keep scrolling themselves (their own lists). */
.sg-panel-body > :deep(*) { flex: 1; min-height: 0; overflow-y: auto; }
</style>
