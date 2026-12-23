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
        <q-icon :name="tab.icon" size="20px" />
        <span v-if="tab.name === 'chat' && chatBadge > 0" :key="chatBadge" class="sg-tab-badge" aria-hidden="true">{{ chatBadge > 9 ? '9+' : chatBadge }}</span>
        <span v-if="tab.name === 'journal' && journalNew > 0" :key="'j' + journalNew" class="sg-tab-badge" aria-hidden="true">{{ journalNew > 9 ? '9+' : journalNew }}</span>
        <q-tooltip v-if="activePanel !== tab.name" class="sg-pop" anchor="center left" self="center right" :offset="[8, 0]">{{ tab.label }}</q-tooltip>
      </button>
      <!-- Gold edge of the open tab: glides from one tab to the next -->
      <span
        class="sg-rail-mark"
        :class="{ 'sg-rail-mark--on': !!activePanel }"
        :style="{ transform: `translateY(${markY}px)` }"
        aria-hidden="true"
      />
    </div>

    <!-- The open panel: same frame for every menu, slides out of the rail -->
    <Transition name="sg-panel">
    <section
      v-if="activePanel"
      :id="panelId"
      class="sg-panel sg-surface sg-surface--gold"
      role="tabpanel"
      :aria-labelledby="`${panelId}-title`"
    >
      <header class="sg-panel-head">
        <q-icon :name="current?.icon" size="20px" class="sg-panel-icon" />
        <h2 :id="`${panelId}-title`" class="sg-panel-title">{{ current?.label }}</h2>
        <!-- Rules: read wider (the map stays visible on the left; remembered on this device) -->
        <button
          v-if="shown === 'rules'"
          type="button"
          class="sg-btn sg-btn--sm sg-panel-widen"
          :aria-pressed="rulesWide"
          :aria-label="rulesWide ? t('game.rules.narrow') : t('game.rules.widen')"
          @click="toggleRulesWide"
        >
          <q-icon :name="rulesWide ? 'mdi-arrow-collapse-horizontal' : 'mdi-arrow-expand-horizontal'" size="18px" />
          <q-tooltip class="sg-pop" anchor="bottom middle" self="top middle" :offset="[0, 6]">{{ rulesWide ? t('game.rules.narrow') : t('game.rules.widen') }}</q-tooltip>
        </button>
        <button type="button" class="sg-btn sg-btn--sm" :aria-label="t('common.close')" @click="emit('close')">
          <q-icon name="mdi-close" size="18px" />
          <q-tooltip class="sg-pop" anchor="bottom middle" self="top middle" :offset="[0, 6]">{{ t('common.close') }}</q-tooltip>
        </button>
      </header>
      <div class="sg-panel-body">
        <!-- Another tab: the frame stays, its content fades -->
        <Transition name="sg-swap" mode="out-in">
        <GameChatPanel v-if="shown === 'chat'" :isMJ="isMJ" />
        <GameScenesPanel v-else-if="shown === 'scenes'" />
        <GameActorsPanel v-else-if="shown === 'actors'" />
        <GamePinsPanel
          v-else-if="shown === 'pins'"
          :stageId="stageId"
          :isMJ="isMJ"
          @startPlacingPin="emit('startPlacingPin')"
          @focusPoint="(x: number, y: number) => emit('focusPoint', x, y)"
          @goToPoint="(stageId: string, x: number, y: number) => emit('goToPoint', stageId, x, y)"
        />
        <GameJournalPanel v-else-if="shown === 'journal'" :isMJ="isMJ" />
        <GameRulesPanel v-else-if="shown === 'rules'" />
        <GameCombatPanel v-else-if="shown === 'combat'" :isMJ="isMJ" :stageId="stageId || null" @focus="emit('focus', $event)" />
        <GameEncounterPanel
          v-else-if="shown === 'encounter'"
          :stageId="stageId || null"
          :spawningId="spawningId"
          @startSpawning="emit('startSpawning', $event)"
          @cancelSpawning="emit('cancelSpawning')"
        />
        <GamePlaylistPanel v-else-if="shown === 'playlist'" :isMJ="isMJ" />
        </Transition>
      </div>
    </section>
    </Transition>
  </aside>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import GameChatPanel from 'src/components/game/chat/GameChatPanel.vue';
import GameScenesPanel from 'src/components/game/scenes/GameScenesPanel.vue';
import GameActorsPanel from 'src/components/game/actors/GameActorsPanel.vue';
import GamePinsPanel from 'src/components/game/pins/GamePinsPanel.vue';
import GameJournalPanel from 'src/components/game/journal/GameJournalPanel.vue';
import GameRulesPanel from 'src/components/game/rules/GameRulesPanel.vue';
import { useRulesWidth } from 'src/composables/game/useRulesWidth';
import { useJournalSeen } from 'src/composables/game/useJournalSeen';
import GameCombatPanel from 'src/components/game/combat/GameCombatPanel.vue';
import GameEncounterPanel from 'src/components/game/encounter/GameEncounterPanel.vue';
import GamePlaylistPanel from 'src/components/game/playlist/GamePlaylistPanel.vue';

export type SidebarPanel = 'chat' | 'scenes' | 'actors' | 'pins' | 'journal' | 'rules' | 'combat' | 'encounter' | 'playlist';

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
  /** Encounter template waiting for its click on the map, if any. */
  spawningId: string | null;
}>();

const emit = defineEmits<{
  select: [panel: SidebarPanel];
  close: [];
  startPlacingPin: [];
  startSpawning: [templateId: string];
  cancelSpawning: [];
  /** Centre the map on a token (combat panel). */
  focus: [tokenId: string];
  focusPoint: [x: number, y: number];
  /** A point of another level: the GM's view goes there, then centres on it. */
  goToPoint: [stageId: string, x: number, y: number];
}>();

const { t } = useI18n();
// Players: journal entries not read yet (remembered on this device).
const { newCount } = useJournalSeen();
const journalNew = computed(() => (props.isMJ ? 0 : newCount.value));
const panelId = `sg-panel-${Math.random().toString(36).slice(2, 8)}`;
const railRef = ref<HTMLElement | null>(null);
const { wide: rulesWide, toggle: toggleRulesWide } = useRulesWidth();

const tabs = computed(() => [
  { name: 'chat' as const, icon: 'mdi-forum-outline', label: t('game.toolbar.chat') },
  { name: 'combat' as const, icon: 'mdi-sword-cross', label: t('game.panel.combat') },
  { name: 'journal' as const, icon: 'mdi-book-open-page-variant-outline', label: t('game.panel.journal') },
  { name: 'rules' as const, icon: 'mdi-script-text-outline', label: t('game.panel.rules') },
  ...(props.isMJ
    ? [
        // GM only: players see their characters on the map and in the group, and their picked-up pins in their inventory.
        { name: 'actors' as const, icon: 'mdi-account-group-outline', label: t('game.panel.actors') },
        { name: 'pins' as const, icon: 'mdi-map-marker-outline', label: t('game.panel.pins') },
        { name: 'scenes' as const, icon: 'mdi-layers-outline', label: t('game.panel.scenes') },
        { name: 'encounter' as const, icon: 'mdi-shield-sword-outline', label: t('game.panel.encounter') },
      ]
    : []),
  // Players only set their volumes there: "Sound"; the GM manages the music.
  { name: 'playlist' as const, icon: 'mdi-music-note-outline', label: props.isMJ ? t('game.panel.playlist') : t('game.panel.sound') },
]);
// Last open panel: its title and content stay while the frame fades out.
const shown = ref<SidebarPanel | null>(props.activePanel);
watch(() => props.activePanel, (p) => { if (p) shown.value = p; });
const current = computed(() => tabs.value.find((x) => x.name === shown.value));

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

// The gold edge follows the open tab (offset inside the rail).
const markY = ref(0);
function placeMark() {
  const el = railRef.value?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
  if (el) markY.value = el.offsetTop;
}
watch(() => [props.activePanel, tabs.value.length], () => { void nextTick(placeMark); }, { immediate: true });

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
  position: relative;
  width: var(--sg-rail);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 6px 0;
}
.sg-tab {
  position: relative;
  width: var(--sg-btn);
  height: var(--sg-btn);
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--ink-muted);
  cursor: pointer;
  transition: background 0.12s, color 0.12s, transform 80ms var(--sg-ease);
}
.sg-tab:hover { background: var(--night-2); color: var(--ink); }
.sg-tab:active { transform: scale(0.94); }
.sg-tab:focus-visible { outline: none; box-shadow: var(--sg-focus); }
.sg-tab[aria-selected='true'] { background: var(--night-2); color: var(--gold); }
.sg-rail-mark {
  position: absolute;
  top: 0;
  right: calc((var(--sg-rail) - var(--sg-btn)) / 2);
  width: 2px;
  height: var(--sg-btn);
  border-radius: 1px;
  background: var(--gold);
  opacity: 0;
  pointer-events: none;
  transition: transform var(--sg-in) var(--sg-ease), opacity var(--sg-quick) var(--sg-ease);
}
.sg-rail-mark--on { opacity: 1; }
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
  /* a new message: the badge pops (re-created on each count) */
  animation: sg-badge-pop 240ms var(--sg-ease);
}
@keyframes sg-badge-pop { from { transform: scale(1.5); opacity: 0.4; } }

.sg-panel {
  width: var(--sg-panel);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.sg-panel-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 8px 8px 14px;
  border-bottom: 1px solid var(--line-soft);
  flex-shrink: 0;
}
.sg-panel-icon { color: var(--gold); }
.sg-panel-title {
  flex: 1;
  margin: 0;
  font-family: var(--font-display);
  font-weight: 400;
  font-size: 1.2rem;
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
