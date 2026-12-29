<!-- Top centre, one column: bosses and turn order, then what the tool in use expects. -->
<template>
  <!-- Top centre, one column: turn order while a combat runs, then the GM's notices -->
  <TransitionGroup v-if="loadState === 'ready'" tag="div" name="sg-banner" class="sg-top-center sg-hud">
    <GameBossBars v-if="bossInCombat" key="bosses" :tokens="tokens" :isMJ="isMJ" />
    <GameInitiativeStrip v-if="combatStore.hasActiveSession" key="initiative" :isMJ="isMJ" :currentUserId="currentUserId" @focus="focusToken" @openCombat="activePanel = 'combat'" />
    <!-- Spawning an encounter / giving an item: the next click on the map, Escape or the button cancels -->
    <div v-if="spawningTemplateId" key="spawn" class="mode-banner mode-banner--action spawn-banner" role="status">
      <q-icon name="mdi-shield-sword" size="16px" />
      <span class="mode-banner-text">{{ t('game.spawn.banner', { name: spawningTemplateName ?? '', tokens: t('game.encounterPanel.tokenCount', spawningTokenCount) }) }}</span>
      <button type="button" class="mode-banner-cancel" @click.stop="cancelSpawning">{{ t('common.cancel') }}</button>
    </div>
    <div v-if="giveItemName !== null" key="give" class="mode-banner mode-banner--action give-banner" role="status">
      <q-icon name="mdi-account-arrow-right" size="16px" />
      <span class="mode-banner-text">{{ t('game.giveMode.banner', { item: giveItemName }) }}</span>
      <button type="button" class="mode-banner-cancel" @click.stop="cancelGive">{{ t('common.cancel') }}</button>
    </div>
    <!-- Placing a pin: the panel closed, say what to do -->
    <div v-if="isMJ && placingPin" key="pin" class="mode-banner" role="status">
      <q-icon name="mdi-map-marker-plus" size="16px" />
      {{ t('game.pinsPanel.placingBanner') }}
    </div>
    <div v-if="isMJ && addingPortal" key="portal" class="mode-banner" role="status">
      <q-icon name="mdi-stairs" size="16px" />
      {{ t('game.portal.placingBanner') }}
    </div>
    <!-- Drawing walls needs Ctrl: say it while a drawing mode is on -->
    <div v-if="isMJ && roofMode" key="roofs" class="mode-banner mode-banner--long" role="status">
      <q-icon name="mdi-home-roof" size="16px" />
      {{ t(selectedRoofId ? 'game.toolDock.roofSelectedBanner' : 'game.toolDock.roofBanner') }}
    </div>
    <div v-if="isMJ && wallMode && wallMode !== 'select'" key="walls" class="mode-banner" role="status">
      <q-icon name="mdi-keyboard-outline" size="16px" />
      {{ t('game.toolDock.drawBanner') }}
    </div>
    <!-- GM: a level without an image is a blank grid; say how to give it one -->
    <div v-if="isMJ && map.currentStage && !map.currentStage.mediaFileId" key="no-image" class="no-image-notice" role="status">
      <q-icon name="mdi-image-off-outline" size="16px" />
      <span>{{ t('game.scene.noImage') }}</span>
      <q-btn dense flat no-caps class="no-image-notice__btn" :label="t('game.scene.chooseImage')" @click="openCurrentStageConfig" />
    </div>
  </TransitionGroup>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { MapStore } from 'src/stores/map';
import { CombatStore } from 'src/stores/combat';
import { injectGamePage } from 'src/composables/game/page/gamePageContext';
import GameInitiativeStrip from 'src/components/game/hud/GameInitiativeStrip.vue';
import GameBossBars from 'src/components/game/hud/GameBossBars.vue';

const { t } = useI18n();
const map = MapStore();
const combatStore = CombatStore();
const {
  isMJ, currentUserId, loadState, tokens, activePanel, bossInCombat, focusToken, openCurrentStageConfig, placingPin,
  spawningTemplateId, spawningTemplateName, spawningTokenCount, cancelSpawning, addingPortal, wallMode, roofMode, selectedRoofId,
  cancelGive, giveItemName,
} = injectGamePage();
</script>

<style scoped lang="scss">
.no-image-notice {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 4px 4px 4px 12px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--sg-surface);
  color: var(--ink-muted);
  font-size: 0.8125rem;

  &__btn { color: var(--gold) !important; font-family: var(--font-display); }
}

/* In the top centre column (.sg-top-center) */
.mode-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--sg-surface);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.5);
  color: var(--ink);
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  pointer-events: none;
  white-space: nowrap;
  .q-icon { color: var(--gold); flex-shrink: 0; }
}
/* Banner with a Cancel button (spawn, give) */
/* Several gestures to say: on two lines rather than off the screen. */
.mode-banner--long { max-width: min(860px, calc(100vw - 180px)); white-space: normal; }
.mode-banner--action {
  max-width: 100%;
  padding: 6px 6px 6px 14px;
  gap: 10px;
  pointer-events: auto;
}
.mode-banner-text { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.mode-banner-cancel {
  height: 32px;
  flex-shrink: 0;
  padding: 0 12px;
  border: 1px solid var(--line-soft);
  border-radius: 4px;
  background: var(--night-0);
  color: var(--ink);
  font: inherit;
  cursor: pointer;
  &:hover { border-color: var(--gold); }
  &:focus-visible { outline: none; box-shadow: var(--sg-focus); }
}

/* Drawing on the map: same rule as in the page, for the elements of this section. */
.cursor-draw * {
  cursor: crosshair !important;
}
</style>
