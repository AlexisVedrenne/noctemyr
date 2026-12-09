<template>
  <div class="game-toolbar">

    <!-- Left: navigation + info -->
    <div class="toolbar-left">
      <button class="toolbar-back" type="button" :aria-label="$t('game.toolbar.back')" @click="emit('back')">
        <q-icon name="mdi-arrow-left" size="18px" />
        <q-tooltip>{{ $t('game.toolbar.back') }}</q-tooltip>
      </button>

      <div class="toolbar-sep" />

      <span class="toolbar-brand">NOCTARIS</span>

      <template v-if="ready">
        <div class="toolbar-sep" />

        <span class="campaign-name">{{ campaignName }}</span>

        <div class="toolbar-sep" />
      </template>

      <!-- Status dropdown (MJ only) -->
      <q-btn-dropdown
        v-if="ready"
        flat dense no-caps
        size="sm"
        class="status-btn"
        :disable="!isMJ"
        :aria-label="$t('game.toolbar.status', { status: statusLabel })"
      >
        <template #label>
          <span class="status-dot" :style="{ background: statusDotColor }" />
          <span class="status-label">{{ statusLabel }}</span>
          <q-icon v-if="isMJ" name="mdi-chevron-down" size="14px" class="q-ml-xs" />
        </template>
        <q-list dense class="status-menu">
          <q-item clickable v-close-popup :active="status === 'Preparation'" @click="emit('changeStatus', 'Preparation')">
            <q-item-section avatar><q-icon name="mdi-cog-outline" size="16px" style="color:#64748B" /></q-item-section>
            <q-item-section>{{ $t('campaign.card.statusPrep') }}</q-item-section>
          </q-item>
          <q-item clickable v-close-popup :active="status === 'Active'" @click="emit('changeStatus', 'Active')">
            <q-item-section avatar><q-icon name="mdi-play-circle-outline" size="16px" style="color:#10B981" /></q-item-section>
            <q-item-section>{{ $t('campaign.card.statusActive') }}</q-item-section>
          </q-item>
          <q-item clickable v-close-popup :active="status === 'Paused'" @click="emit('changeStatus', 'Paused')">
            <q-item-section avatar><q-icon name="mdi-pause-circle-outline" size="16px" style="color:#F59E0B" /></q-item-section>
            <q-item-section>{{ $t('campaign.card.statusPaused') }}</q-item-section>
          </q-item>
          <q-item clickable v-close-popup :active="status === 'Ended'" @click="emit('changeStatus', 'Ended')">
            <q-item-section avatar><q-icon name="mdi-stop-circle-outline" size="16px" style="color:#EF4444" /></q-item-section>
            <q-item-section>{{ $t('campaign.card.statusEnded') }}</q-item-section>
          </q-item>
        </q-list>
      </q-btn-dropdown>
    </div>

    <div class="toolbar-spacer" />

    <!-- Right: panel buttons -->
    <div v-if="ready" class="toolbar-right">
      <button
        v-if="isMJ"
        class="panel-btn"
        :class="{ 'panel-btn--active': activePanel === 'scenes' }"
        type="button"
        :aria-label="$t('game.panel.scenes')"
        @click="emit('openPanel', 'scenes')"
      >
        <q-icon name="mdi-layers-outline" size="18px" />
        <q-tooltip>{{ $t('game.panel.scenes') }}</q-tooltip>
      </button>

      <button
        v-if="isMJ"
        class="panel-btn"
        :class="{ 'panel-btn--active': activePanel === 'actors' }"
        type="button"
        :aria-label="$t('game.panel.actors')"
        @click="emit('openPanel', 'actors')"
      >
        <q-icon name="mdi-account-group-outline" size="18px" />
        <q-tooltip>{{ $t('game.panel.actors') }}</q-tooltip>
      </button>

      <button
        v-if="isMJ"
        class="panel-btn"
        :class="{ 'panel-btn--active': activePanel === 'pins' }"
        type="button"
        :aria-label="$t('game.panel.pins')"
        @click="emit('openPanel', 'pins')"
      >
        <q-icon name="mdi-map-marker-outline" size="18px" />
        <q-tooltip>{{ $t('game.panel.pins') }}</q-tooltip>
      </button>

      <button
        class="panel-btn"
        :class="{ 'panel-btn--active': activePanel === 'journal' }"
        type="button"
        :aria-label="$t('game.panel.journal')"
        @click="emit('openPanel', 'journal')"
      >
        <q-icon name="mdi-book-open-outline" size="18px" />
        <q-tooltip>{{ $t('game.panel.journal') }}</q-tooltip>
      </button>

      <button
        class="panel-btn"
        :class="{ 'panel-btn--active': activePanel === 'combat' }"
        type="button"
        :aria-label="$t('game.panel.combat')"
        @click="emit('openPanel', 'combat')"
      >
        <q-icon name="mdi-sword" size="18px" />
        <q-tooltip>{{ $t('game.panel.combat') }}</q-tooltip>
      </button>

      <button
        v-if="isMJ"
        class="panel-btn"
        :class="{ 'panel-btn--active': activePanel === 'encounter' }"
        type="button"
        :aria-label="$t('game.panel.encounter')"
        @click="emit('openPanel', 'encounter')"
      >
        <q-icon name="mdi-shield-sword" size="18px" />
        <q-tooltip>{{ $t('game.panel.encounter') }}</q-tooltip>
      </button>

      <button
        class="panel-btn"
        :class="{ 'panel-btn--active': activePanel === 'playlist' }"
        type="button"
        :aria-label="isMJ ? $t('game.panel.playlist') : $t('game.panel.sound')"
        @click="emit('openPanel', 'playlist')"
      >
        <q-icon :name="isMJ ? 'mdi-playlist-music' : 'mdi-volume-high'" size="18px" />
        <q-tooltip>{{ isMJ ? $t('game.panel.playlist') : $t('game.panel.sound') }}</q-tooltip>
      </button>

      <button
        class="panel-btn"
        :class="{ 'panel-btn--active': chatOpen }"
        type="button"
        :aria-label="$t('game.toolbar.chat')"
        @click="emit('openPanel', 'chat')"
      >
        <q-icon name="mdi-chat-outline" size="18px" />
        <q-tooltip>{{ $t('game.toolbar.chat') }}</q-tooltip>
      </button>

      <div class="toolbar-sep" />

      <button
        v-if="isMJ"
        class="panel-btn panel-btn--accent"
        type="button"
        :aria-label="$t('game.toolbar.settings')"
        @click="emit('openSettings')"
      >
        <q-icon name="mdi-cog-outline" size="18px" />
        <q-tooltip>{{ $t('game.toolbar.settings') }}</q-tooltip>
      </button>

      <button
        class="panel-btn"
        type="button"
        :aria-label="isFullscreen ? $t('game.toolbar.exitFullscreen') : $t('game.toolbar.fullscreen')"
        @click="emit('toggleFullscreen')"
      >
        <q-icon :name="isFullscreen ? 'mdi-fullscreen-exit' : 'mdi-fullscreen'" size="18px" />
        <q-tooltip>{{ isFullscreen ? $t('game.toolbar.exitFullscreen') : $t('game.toolbar.fullscreen') }}</q-tooltip>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

type Panel = 'scenes' | 'actors' | 'pins' | 'journal' | 'combat' | 'encounter' | 'chat' | 'playlist' | null;

const props = defineProps<{
  campaignName: string;
  isMJ: boolean;
  status: string;
  statusColor: string;
  statusLabel: string;
  activePanel: Panel;
  chatOpen: boolean;
  /** False while the game is loading or could not be loaded: no status menu, no panels. */
  ready: boolean;
  isFullscreen: boolean;
}>();

const emit = defineEmits<{
  back: [];
  changeStatus: [status: string];
  openPanel: [panel: Exclude<Panel, null>];
  openSettings: [];
  toggleFullscreen: [];
}>();

const statusDotColor = computed(() => {
  const map: Record<string, string> = {
    Preparation: '#64748B',
    Active: '#10B981',
    Paused: '#F59E0B',
    Ended: '#EF4444',
  };
  return map[props.status] ?? '#64748B';
});
</script>

<style scoped lang="scss">
// Toolbar container — dark glass, toujours visible sur map
.game-toolbar {
  display: flex;
  align-items: center;
  height: 48px;
  padding: 0 10px;
  background: rgba(13, 12, 30, 0.92);
  backdrop-filter: blur(16px) saturate(1.3);
  -webkit-backdrop-filter: blur(16px) saturate(1.3);
  border-bottom: 1px solid rgba(99, 102, 241, 0.22);
  box-shadow: 0 2px 20px rgba(0, 0, 0, 0.60);
  position: relative;
  z-index: 20;
  gap: 0;
}

.toolbar-spacer { flex: 1; }

// ── Left ──
.toolbar-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.toolbar-back {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 7px;
  background: rgba(255, 255, 255, 0.07);
  color: rgba(165, 180, 252, 0.70);
  cursor: pointer;
  transition: background 150ms ease, color 150ms ease;

  &:hover {
    background: rgba(255, 255, 255, 0.12);
    color: #EEF2FF;
  }
}

.toolbar-sep {
  width: 1px;
  height: 20px;
  background: rgba(167, 139, 250, 0.18);
  flex-shrink: 0;
}

.toolbar-brand {
  font-family: 'Gloock', serif;
  font-size: 12px;
  font-weight: 400;
  letter-spacing: 0.10em;
  background: linear-gradient(135deg, #6366F1 0%, #A78BFA 55%, #F59E0B 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  white-space: nowrap;
}

.campaign-name {
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  font-weight: 500;
  color: rgba(238, 242, 255, 0.80);
  white-space: nowrap;
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
}

// ── Status dropdown ──
.status-btn {
  :deep(.q-btn__content) {
    display: flex;
    align-items: center;
    gap: 5px;
    padding: 0 8px;
  }

  :deep(.q-btn) {
    background: rgba(255, 255, 255, 0.07) !important;
    border: 1px solid rgba(167, 139, 250, 0.15) !important;
    border-radius: 7px !important;
    color: rgba(238, 242, 255, 0.75) !important;
    font-family: 'Inter', sans-serif !important;
    font-size: 12px !important;
    height: 28px;
    transition: background 150ms ease !important;

    &:hover { background: rgba(255, 255, 255, 0.12) !important; }
  }

  // Masquer la flèche Quasar par défaut (on la gère nous-mêmes)
  :deep(.q-btn-dropdown__arrow) { display: none; }
}

.status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
  box-shadow: 0 0 5px currentColor;
}

.status-label {
  font-size: 12px;
  font-weight: 500;
  color: rgba(238, 242, 255, 0.80);
}

.status-menu {
  background: rgba(18, 16, 44, 0.96) !important;
  backdrop-filter: blur(16px);
  border: 1px solid rgba(167, 139, 250, 0.18) !important;
  border-radius: 10px !important;
  padding: 4px !important;
  min-width: 160px;

  :deep(.q-item) {
    border-radius: 7px;
    color: rgba(238, 242, 255, 0.70);
    font-family: 'Inter', sans-serif;
    font-size: 13px;
    min-height: 34px;
    transition: background 120ms ease;

    &:hover { background: rgba(99, 102, 241, 0.12) !important; }
    &.q-item--active { background: rgba(99, 102, 241, 0.18) !important; color: #818CF8 !important; }
  }
}

// ── Right ──
.toolbar-right {
  display: flex;
  align-items: center;
  gap: 3px;
}

// Bouton panel — fond semi-opaque garanti visible sur toute map
.panel-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: none;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.07);
  color: rgba(165, 180, 252, 0.55);
  cursor: pointer;
  transition: background 150ms ease, color 150ms ease;
  flex-shrink: 0;

  &:hover {
    background: rgba(255, 255, 255, 0.13);
    color: rgba(238, 242, 255, 0.90);
  }

  &--active {
    background: rgba(99, 102, 241, 0.28);
    color: #818CF8;
    box-shadow: 0 0 0 1px rgba(99, 102, 241, 0.35);
  }

  &--accent {
    color: rgba(245, 158, 11, 0.70);
    &:hover { color: #F59E0B; background: rgba(245, 158, 11, 0.10); }
  }
}
</style>
