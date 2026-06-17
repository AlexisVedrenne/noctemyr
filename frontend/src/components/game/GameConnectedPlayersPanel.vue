<template>
  <div class="connected-players-panel" :class="{ 'connected-players-panel--collapsed': collapsed }">
    <div class="connected-players-panel__header" @click="collapsed = !collapsed">
      <q-icon name="mdi-account-group" size="16px" />
      <span class="connected-players-panel__title">Joueurs</span>
      <span class="connected-players-panel__count">({{ connectedCount }}/{{ players.length }})</span>
      <q-icon :name="collapsed ? 'mdi-chevron-up' : 'mdi-chevron-down'" size="16px" class="q-ml-auto" />
    </div>

    <transition name="panel-slide">
      <div v-if="!collapsed" class="connected-players-panel__list">
        <div
          v-for="player in players"
          :key="player.id ?? ''"
          class="connected-player"
        >
          <div
            class="connected-player__avatar"
            :style="{ background: player.color ?? '#607080' }"
          >
            {{ initials(player) }}
          </div>
          <div class="connected-player__info">
            <span class="connected-player__pseudo">{{ player.pseudo ?? '—' }}</span>
            <span v-if="player.pronouns" class="connected-player__pronouns">({{ player.pronouns }})</span>
            <span class="connected-player__token">{{ characterNameFor(player.id) }}</span>
          </div>
          <span
            class="connected-player__dot"
            :class="isConnected(player.id) ? 'connected-player__dot--on' : 'connected-player__dot--off'"
          />
        </div>
        <div v-if="players.length === 0" class="connected-player__empty">Aucun joueur</div>
      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { CampaignStore } from 'src/stores/campaign';
import { CharacterStore } from 'src/stores/character';

const campaign = CampaignStore();
const characterStore = CharacterStore();

const collapsed = ref(false);

const players = computed(() => campaign.currentPlayers);
const connectedCount = computed(
  () => players.value.filter((p) => campaign.connectedUserIds.includes(p.id ?? '')).length,
);

function isConnected(userId: string | null | undefined): boolean {
  return !!userId && campaign.connectedUserIds.includes(userId);
}

function initials(player: { pseudo?: string | null | undefined; firstName?: string | null | undefined; lastName?: string | null | undefined }): string {
  const p = player.pseudo ?? player.firstName ?? player.lastName ?? '?';
  return p.slice(0, 2).toUpperCase();
}

function characterNameFor(userId: string | null | undefined): string {
  if (!userId) return '—';
  const char = characterStore.currentCharacters.find((c) => c.owner?.id === userId);
  return char?.name ?? '—';
}
</script>

<style scoped lang="scss">
.connected-players-panel {
  position: fixed;
  bottom: 16px;
  left: 16px;
  z-index: 10;
  background: rgba(18, 18, 28, 0.88);
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 10px;
  min-width: 190px;
  max-width: 240px;
  backdrop-filter: blur(8px);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
  user-select: none;

  &--collapsed {
    min-width: unset;
  }
}

.connected-players-panel__header {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  cursor: pointer;
  color: rgba(255, 255, 255, 0.7);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.04em;

  &:hover {
    color: #fff;
  }
}

.connected-players-panel__count {
  color: rgba(255, 255, 255, 0.4);
  font-weight: 400;
}

.connected-players-panel__list {
  border-top: 1px solid rgba(255, 255, 255, 0.06);
  padding: 6px 0;
}

.connected-player {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 10px;

  &__avatar {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 10px;
    font-weight: 700;
    color: rgba(0, 0, 0, 0.75);
    flex-shrink: 0;
  }

  &__info {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
    gap: 1px;
  }

  &__pseudo {
    font-size: 12px;
    font-weight: 600;
    color: rgba(255, 255, 255, 0.85);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__pronouns {
    font-size: 10px;
    color: rgba(255, 255, 255, 0.35);
  }

  &__token {
    font-size: 10px;
    color: rgba(255, 255, 255, 0.45);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;

    &--on {
      background: #4caf50;
      box-shadow: 0 0 4px rgba(76, 175, 80, 0.7);
    }

    &--off {
      background: rgba(255, 255, 255, 0.2);
    }
  }

  &__empty {
    padding: 6px 10px;
    font-size: 11px;
    color: rgba(255, 255, 255, 0.3);
  }
}

.panel-slide-enter-active,
.panel-slide-leave-active {
  transition: all 0.18s ease;
  overflow: hidden;
}

.panel-slide-enter-from,
.panel-slide-leave-to {
  opacity: 0;
  max-height: 0;
}

.panel-slide-enter-to,
.panel-slide-leave-from {
  opacity: 1;
  max-height: 300px;
}
</style>
