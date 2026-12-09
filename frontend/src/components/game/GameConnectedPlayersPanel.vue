<template>
  <div class="connected-players-panel" :class="{ 'connected-players-panel--collapsed': collapsed }">
    <div class="connected-players-panel__header" @click="collapsed = !collapsed">
      <q-icon name="mdi-account-group" size="16px" />
      <span class="connected-players-panel__title">{{ $t('game.connectedPlayers.title') }}</span>
      <span class="connected-players-panel__count">({{ connectedCount }}/{{ players.length }})</span>
      <button
        class="mic-btn"
        :class="{ 'mic-btn--active': micEnabled }"
        type="button"
        :aria-label="micEnabled ? $t('game.connectedPlayers.micDisable') : $t('game.connectedPlayers.micEnable')"
        :aria-pressed="micEnabled"
        @click.stop="emit('toggleMic')"
      >
        <q-icon :name="micEnabled ? 'mdi-microphone' : 'mdi-microphone-off'" size="14px" />
        <q-tooltip anchor="center right" self="center left" :delay="400">
          {{ micEnabled ? $t('game.connectedPlayers.micDisable') : $t('game.connectedPlayers.micEnable') }}
        </q-tooltip>
      </button>
      <button
        type="button"
        class="collapse-btn"
        :aria-label="$t('game.connectedPlayers.title')"
        :aria-expanded="!collapsed"
        @click.stop="collapsed = !collapsed"
      >
        <q-icon :name="collapsed ? 'mdi-chevron-up' : 'mdi-chevron-down'" size="16px" />
      </button>
    </div>

    <transition name="panel-slide">
      <div v-if="!collapsed" class="connected-players-panel__list">
        <div v-if="availableDevices && availableDevices.length > 1" class="device-row">
          <q-icon name="mdi-microphone-settings" size="12px" class="device-row__icon" />
          <select
            class="device-select"
            :aria-label="$t('game.connectedPlayers.micDevice')"
            :value="selectedDeviceId"
            @change="emit('deviceChange', ($event.target as HTMLSelectElement).value)"
          >
            <option
              v-for="dev in availableDevices"
              :key="dev.deviceId"
              :value="dev.deviceId"
            >
              {{ dev.label || $t('game.connectedPlayers.micFallback', { n: availableDevices.indexOf(dev) + 1 }) }}
            </option>
          </select>
        </div>
        <div
          v-for="player in players"
          :key="player.id ?? ''"
          class="connected-player"
        >
          <div
            class="connected-player__avatar"
            :style="{ background: player.color ?? '#607080' }"
            :class="{ 'connected-player__avatar--speaking': isSpeaking(player.id) }"
          >
            {{ initials(player) }}
          </div>
          <div class="connected-player__info">
            <span class="connected-player__pseudo">{{ player.pseudo ?? '—' }}</span>
            <span v-if="player.pronouns" class="connected-player__pronouns">({{ player.pronouns }})</span>
            <span class="connected-player__token">{{ characterNameFor(player.id) }}</span>
          </div>
          <q-icon
            v-if="isSpeaking(player.id)"
            name="mdi-microphone"
            size="12px"
            class="connected-player__speaking-icon"
          />
          <span
            class="connected-player__dot"
            :class="isConnected(player.id) ? 'connected-player__dot--on' : 'connected-player__dot--off'"
            role="img"
            :aria-label="isConnected(player.id) ? $t('game.connectedPlayers.online') : $t('game.connectedPlayers.offline')"
            :title="isConnected(player.id) ? $t('game.connectedPlayers.online') : $t('game.connectedPlayers.offline')"
          />
        </div>
        <div v-if="players.length === 0" class="connected-player__empty">{{ $t('game.connectedPlayers.empty') }}</div>
      </div>
    </transition>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { CampaignStore } from 'src/stores/campaign';
import { CharacterStore } from 'src/stores/character';

const props = defineProps<{
  speakingUserIds?: Set<string>;
  micEnabled?: boolean;
  availableDevices?: MediaDeviceInfo[];
  selectedDeviceId?: string;
}>();

const emit = defineEmits<{
  toggleMic: [];
  deviceChange: [deviceId: string];
}>();

const { t: $t } = useI18n();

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

function isSpeaking(userId: string | null | undefined): boolean {
  return !!userId && (props.speakingUserIds?.has(userId) ?? false);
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

.collapse-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  cursor: pointer;
  flex-shrink: 0;

  &:hover { background: rgba(255, 255, 255, 0.08); }
  &:focus-visible { outline: 2px solid #A5B4FC; outline-offset: 1px; }
}

.connected-players-panel__count {
  color: rgba(255, 255, 255, 0.65);
  font-weight: 400;
}

.mic-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border: none;
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.06);
  color: #A5B4FC;
  cursor: pointer;
  transition: background 140ms, color 140ms;
  flex-shrink: 0;
  margin-left: auto;

  &:hover {
    background: rgba(255, 255, 255, 0.12);
    color: rgba(238, 242, 255, 0.9);
  }

  &--active {
    background: rgba(74, 222, 128, 0.18) !important;
    color: #4ade80 !important;
    box-shadow: 0 0 0 1px rgba(74, 222, 128, 0.3);
  }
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
    transition: box-shadow 200ms;

    &--speaking {
      box-shadow: 0 0 0 2px #4ade80, 0 0 8px rgba(74, 222, 128, 0.5);
      animation: speaking-pulse 1s ease-in-out infinite;
    }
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
    font-size: 11px;
    color: rgba(255, 255, 255, 0.7);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  &__speaking-icon {
    color: #4ade80;
    flex-shrink: 0;
    animation: speaking-pulse 1s ease-in-out infinite;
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

.device-row {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px 6px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);

  &__icon {
    color: rgba(165, 180, 252, 0.4);
    flex-shrink: 0;
  }
}

.device-select {
  flex: 1;
  min-width: 0;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.10);
  border-radius: 5px;
  color: rgba(255, 255, 255, 0.75);
  font-size: 10px;
  padding: 3px 6px;
  cursor: pointer;
  outline: none;
  appearance: none;
  -webkit-appearance: none;

  &:focus {
    border-color: rgba(99, 102, 241, 0.5);
    color: #fff;
  }

  option {
    background: #1a1a2e;
    color: rgba(255, 255, 255, 0.85);
  }
}

@keyframes speaking-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.4; }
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
