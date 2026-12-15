<template>
  <section class="sg-party sg-surface" :aria-label="$t('game.connectedPlayers.title')">
    <button
      type="button"
      class="party-head"
      :aria-expanded="!collapsed"
      @click="collapsed = !collapsed"
    >
      <q-icon name="mdi-account-group" size="18px" class="party-head-icon" />
      <span class="party-title">{{ $t('game.connectedPlayers.title') }}</span>
      <span class="party-count">{{ connectedCount }} / {{ players.length }}</span>
      <q-icon :name="collapsed ? 'mdi-chevron-up' : 'mdi-chevron-down'" size="18px" class="party-muted" />
    </button>

    <ul v-if="!collapsed" class="party-list">
      <li
        v-for="m in members"
        :key="m.id"
        class="member"
        :class="{ 'member--off': !m.online, 'member--talk': m.speaking, [`member--${flashes[m.id]}`]: !!flashes[m.id] }"
      >
        <span class="member-av" aria-hidden="true">
          <span class="member-p" :style="{ '--c': m.color }">
            <img v-if="m.portrait" :src="m.portrait" alt="" />
            <span v-else>{{ m.initials }}</span>
          </span>
          <!-- Speaking: a ring that widens and fades -->
          <i v-if="m.speaking" class="member-ring" />
        </span>
        <span class="member-text">
          <span class="member-name">
            <q-icon v-if="m.isGm" name="mdi-crown" size="14px" class="member-gm" />
            {{ m.title }}
            <small>{{ m.subtitle }}</small>
          </span>
          <span v-if="m.hp" class="member-hp" :title="`${m.hp.current} / ${m.hp.max}`">
            <span class="hp" :class="[m.hp.tone, flashes[m.id] ? `hp--${flashes[m.id]}` : '']"><i :style="{ transform: `scaleX(${m.hp.pct / 100})` }" /></span>
            <span class="hp-num">{{ m.hp.current }}/{{ m.hp.max }}</span>
          </span>
        </span>
        <span class="sr-only">{{ m.online ? $t('game.connectedPlayers.online') : $t('game.connectedPlayers.offline') }}</span>
        <q-icon v-if="m.speaking" name="mdi-microphone" size="14px" class="member-talk-icon" :aria-label="$t('game.connectedPlayers.speaking')" />
      </li>
      <li v-if="players.length === 0" class="party-empty">{{ $t('game.connectedPlayers.empty') }}</li>
    </ul>

    <footer v-if="!collapsed" class="party-foot">
      <button
        type="button"
        class="sg-btn sg-btn--sm"
        :aria-pressed="!!micEnabled"
        :aria-label="micEnabled ? $t('game.connectedPlayers.micDisable') : $t('game.connectedPlayers.micEnable')"
        @click="emit('toggleMic')"
      >
        <q-icon :name="micEnabled ? 'mdi-microphone' : 'mdi-microphone-off'" size="18px" />
        <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 8]">
          {{ micEnabled ? $t('game.connectedPlayers.micDisable') : $t('game.connectedPlayers.micEnable') }}
        </q-tooltip>
      </button>
      <select
        v-if="availableDevices && availableDevices.length > 1"
        class="party-device"
        :aria-label="$t('game.connectedPlayers.micDevice')"
        :value="selectedDeviceId"
        @change="emit('deviceChange', ($event.target as HTMLSelectElement).value)"
      >
        <option v-for="(dev, i) in availableDevices" :key="dev.deviceId" :value="dev.deviceId">
          {{ dev.label || $t('game.connectedPlayers.micFallback', { n: i + 1 }) }}
        </option>
      </select>
      <span v-else class="party-muted party-mic-label">{{ micEnabled ? $t('game.connectedPlayers.micOn') : $t('game.connectedPlayers.micOff') }}</span>
    </footer>
  </section>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { CampaignStore } from 'src/stores/campaign';
import { CharacterStore } from 'src/stores/character';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';
import session from 'src/plugin/localStorage';
import { mediaUrl } from 'src/utils/mediaUrl';
import { useHpFlash } from 'src/composables/useHpFlash';

/**
 * Party frames of the game HUD (bottom left): one line per member — the
 * player's character, their name, HP, who is online and who speaks — and the
 * microphone.
 */
const props = defineProps<{
  speakingUserIds?: Set<string>;
  micEnabled?: boolean;
  availableDevices?: MediaDeviceInfo[];
  selectedDeviceId?: string;
  isMJ?: boolean;
}>();

const emit = defineEmits<{
  toggleMic: [];
  deviceChange: [deviceId: string];
}>();

const campaign = CampaignStore();
const characterStore = CharacterStore();
const currentUserId = session.getUser()?.id ?? '';

const collapsed = ref(false);
const players = computed(() => campaign.currentPlayers);
const connectedCount = computed(() => players.value.filter((p) => campaign.connectedUserIds.includes(p.id ?? '')).length);

// Players see the others' HP only when the campaign shows HP to players (combat setting).
const showHpToPlayers = computed(() => {
  const s = campaign.currentCampaign?.settingsJson;
  if (!s) return true;
  try { return JSON.parse(s)?.combat?.showHpToPlayers ?? true; } catch { return true; }
});

const members = computed(() => {
  const adapter = gameSystemRegistry.get(campaign.currentCampaign?.gameSystemKey ?? '')?.adapter;
  const list = players.value.map((p) => {
    const id = p.id ?? '';
    const isGm = p.campaignRole === 'GameMaster' || p.campaignRole === 'Owner';
    const character = isGm ? undefined : characterStore.currentCharacters.find((c) => c.owner?.id === id);
    const pseudo = p.pseudo ?? '—';
    const pronouns = p.pronouns ? ` (${p.pronouns})` : '';
    let hp: { current: number; max: number; pct: number; tone: string } | null = null;
    const hpAllowed = props.isMJ || id === currentUserId || showHpToPlayers.value;
    if (character && adapter && hpAllowed) {
      const v = adapter.getHp(character.sheetData ?? '');
      if (v.max > 0) {
        const pct = Math.max(0, Math.min(100, Math.round((v.current / v.max) * 100)));
        hp = { current: v.current, max: v.max, pct, tone: pct <= 25 ? 'low' : pct <= 50 ? 'mid' : '' };
      }
    }
    return {
      id,
      isGm,
      color: p.color ?? '#AEB9D3',
      title: character?.name ?? pseudo,
      subtitle: character ? `${pseudo}${pronouns}` : `${isGm ? 'MJ' : ''}${pronouns}`,
      initials: (character?.name ?? pseudo).slice(0, 2).toUpperCase(),
      portrait: character?.mediaFileId ? mediaUrl(character.mediaFileId, true) : null,
      online: campaign.connectedUserIds.includes(id),
      speaking: props.speakingUserIds?.has(id) ?? false,
      hp,
    };
  });
  // The GM first, then the players.
  return list.sort((a, b) => Number(b.isGm) - Number(a.isGm));
});

// A member losing / gaining HP: their line flashes red / green.
const flashes = useHpFlash(() => Object.fromEntries(members.value.map((m) => [m.id, m.hp?.current])));
</script>

<style scoped>
.sg-party {
  width: 232px;
  display: flex;
  flex-direction: column;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
}
.party-head {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 8px 10px;
  border: 0;
  border-radius: 8px;
  background: none;
  color: var(--ink);
  font: inherit;
  cursor: pointer;
  text-align: left;
}
.party-head:hover { background: var(--night-2); }
.party-head:focus-visible { outline: none; box-shadow: var(--sg-focus); }
.party-head-icon { color: var(--gold); }
.party-title { flex: 1; font-family: var(--font-display); font-size: 1.05rem; }
.party-count { font-size: 0.6875rem; color: var(--ink-muted); }
.party-muted { color: var(--ink-muted); }

.party-list { list-style: none; margin: 0; padding: 0 6px 6px; display: flex; flex-direction: column; gap: 2px; max-height: 40vh; overflow-y: auto; }
.member { position: relative; display: flex; align-items: center; gap: 10px; padding: 4px; border-radius: 6px; }
.member--hit::after,
.member--heal::after { content: ''; position: absolute; inset: 0; border-radius: 6px; pointer-events: none; animation: sg-flash 700ms ease-out forwards; }
.member--hit::after { background: rgba(248, 113, 113, 0.22); }
.member--heal::after { background: rgba(74, 222, 128, 0.2); }
.member-av { position: relative; flex-shrink: 0; }
.member--off { opacity: 0.55; }
.member-p {
  position: relative;
  width: 38px;
  height: 38px;
  flex-shrink: 0;
  border-radius: 50%;
  border: 2px solid var(--c);
  display: grid;
  place-items: center;
  background: var(--night-0);
  color: var(--c);
  font-size: 0.75rem;
  overflow: hidden;
}
.member-p img { width: 100%; height: 100%; object-fit: cover; }
.member--talk .member-p { border-color: var(--ok); }
.member-ring {
  position: absolute;
  inset: -3px;
  border: 2px solid var(--ok);
  border-radius: 50%;
  pointer-events: none;
  animation: member-talk 1.4s var(--sg-ease) infinite;
}
@keyframes member-talk {
  from { transform: scale(1); opacity: 0.8; }
  to { transform: scale(1.3); opacity: 0; }
}
.member-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.member-name { display: flex; align-items: baseline; gap: 6px; min-width: 0; font-family: var(--font-display); font-size: 1rem; line-height: 1.1; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.member-name small { font-family: var(--font-mono); font-size: 0.625rem; color: var(--ink-muted); overflow: hidden; text-overflow: ellipsis; }
.member-gm { color: var(--gold); align-self: center; }
.member-hp { display: flex; align-items: center; gap: 6px; }
.hp { position: relative; flex: 1; height: 6px; border-radius: 3px; background: rgba(255, 255, 255, 0.1); overflow: hidden; }
.hp > i { display: block; width: 100%; height: 100%; transform-origin: left; transition: transform 400ms var(--sg-ease); background: linear-gradient(90deg, #16A34A, #4ADE80); }
.hp.mid > i { background: linear-gradient(90deg, #B45309, #FBBF24); }
.hp.low > i { background: linear-gradient(90deg, #991B1B, #F87171); }
.hp-num { font-size: 0.625rem; color: var(--ink-muted); font-variant-numeric: tabular-nums; }
.member-talk-icon { color: var(--ok); }
.party-empty { padding: 8px; color: var(--ink-muted); }

.party-foot { display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-top: 1px solid var(--line-soft); }
.party-mic-label { font-size: 0.6875rem; }
.party-device {
  flex: 1;
  min-width: 0;
  height: 30px;
  border: 1px solid var(--line-soft);
  border-radius: 4px;
  background: var(--night-0);
  color: var(--ink);
  font: inherit;
  font-size: 0.75rem;
}
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
</style>
