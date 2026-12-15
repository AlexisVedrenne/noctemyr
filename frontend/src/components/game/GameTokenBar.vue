<template>
  <!-- Rises from the bottom when a token is selected -->
  <Transition name="sg-rise">
  <section v-if="token?.character" class="sg-tokenbar sg-surface sg-surface--gold" :aria-label="t('game.tokenBar.label', { name: label })">
    <!-- Who (another token: fades in place) -->
    <Transition name="sg-swap" mode="out-in">
    <div :key="token.id" class="tb-who">
      <span class="tb-portrait" aria-hidden="true">
        <img v-if="portrait" :src="portrait" alt="" />
        <q-icon v-else name="mdi-account" size="24px" />
      </span>
      <div class="tb-id">
        <div class="tb-name">{{ label }}</div>
        <div class="tb-meta">
          <span v-if="token.character.type?.name">{{ token.character.type.name }}</span>
          <span v-if="token.character.owner?.pseudo"> · {{ token.character.owner.pseudo }}</span>
        </div>
        <div v-if="hp || defense !== null" class="tb-hp">
          <template v-if="hp">
            <span class="hp" :class="[hp.tone, flash ? `hp--${flash}` : '']" :title="`${hp.current} / ${hp.max}`"><i :style="{ transform: `scaleX(${hp.pct / 100})` }" /></span>
            <b>{{ hp.current }} / {{ hp.max }}</b>
          </template>
          <span v-if="defense !== null" class="tb-def">{{ t('game.tokenBar.defense', { n: defense }) }}</span>
        </div>
        <div v-if="token.conditions?.length" class="tb-conds">
          <span
            v-for="c in token.conditions"
            :key="c.id"
            class="tb-cond"
            :style="{ '--c': c.conditionDefinition.color }"
            :aria-label="c.conditionDefinition.label"
          >
            <q-icon :name="c.conditionDefinition.iconMdi" size="13px" />
            <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 6]">{{ c.conditionDefinition.label }}</q-tooltip>
          </span>
        </div>
      </div>
    </div>
    </Transition>

    <!-- What can be done with it -->
    <div v-if="canControl" class="tb-acts">
      <button
        v-for="a in actions"
        :key="a.key"
        type="button"
        class="sg-btn"
        :aria-label="a.label"
        @click="a.run($event)"
      >
        <q-icon :name="a.icon" size="18px" />
        <q-tooltip class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 8]">{{ a.label }}</q-tooltip>
      </button>
    </div>

    <!-- Dice -->
    <div class="tb-dice">
      <button type="button" class="tb-dice-btn" :aria-expanded="diceOpen" :disabled="diceOff" @click="diceOpen = !diceOpen">
        <q-icon name="mdi-dice-d20-outline" size="20px" />
        {{ t('game.tokenBar.roll') }}
        <q-tooltip v-if="diceOff" class="sg-pop" anchor="top middle" self="bottom middle" :offset="[0, 8]">{{ t('game.chatPanel.diceOff') }}</q-tooltip>
      </button>
      <Transition name="sg-pop-up">
      <div v-if="diceOpen" class="tb-dice-pop sg-surface sg-surface--gold" role="group" :aria-label="t('game.tokenBar.roll')" @keydown.esc.stop="diceOpen = false">
        <div class="tb-dice-row">
          <button
            v-for="d in DICE"
            :key="d"
            type="button"
            class="tb-die"
            :class="{ 'tb-die--d20': d === 20 }"
            :aria-label="t('game.tokenBar.rollDie', { n: d })"
            @click="roll(d)"
          >d{{ d }}</button>
        </div>
        <label class="tb-secret">
          <input v-model="secret" type="checkbox" />
          <span>{{ t('game.tokenBar.secret') }}</span>
        </label>
        <p class="tb-dice-hint">{{ t('game.tokenBar.chatHint') }} <kbd>/r 2d6+3</kbd> <kbd>/sr 1d20</kbd></p>
      </div>
      </Transition>
    </div>
  </section>
  </Transition>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { CampaignStore } from 'src/stores/campaign';
import { ChatStore } from 'src/stores/chat';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';
import { tokenSheet } from 'src/game-systems/core/sheetAccess';
import { tokenLabel } from 'src/utils/tokenLabel';
import { useHpFlash } from 'src/composables/useHpFlash';
import { mediaUrl } from 'src/utils/mediaUrl';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';

/**
 * Selected token bar of the game HUD (bottom centre): portrait, HP, defense,
 * conditions, the actions its owner or the GM can take, and a dice tray.
 */
const props = defineProps<{
  token: TokenDto | null;
  stageTokens: TokenDto[];
  isMJ: boolean;
  currentUserId: string | null;
  inCombat: boolean;
  /** Dice turned off for the players by the GM. */
  diceOff: boolean;
}>();

const emit = defineEmits<{
  openSheet: [tab: 'sheet' | 'inventory'];
  openConditions: [position: { x: number; y: number }];
  openWardrobe: [position: { x: number; y: number }];
  openCombat: [];
  remove: [];
}>();

const { t } = useI18n();
const campaign = CampaignStore();
const chat = ChatStore();

const DICE = [4, 6, 8, 10, 12, 20, 100];
const diceOpen = ref(false);
const secret = ref(false);
watch(() => props.token?.id, () => { diceOpen.value = false; });

const isOwner = computed(() => !!props.currentUserId && props.token?.character?.owner?.id === props.currentUserId);
const canControl = computed(() => props.isMJ || isOwner.value);
const label = computed(() => (props.token ? tokenLabel(props.token, props.stageTokens) : ''));
const portrait = computed(() => {
  const c = props.token?.character;
  const id = c?.mediaFileId ?? c?.tokenMediaFileId;
  return id ? mediaUrl(id, true) : null;
});

const adapter = computed(() => gameSystemRegistry.get(campaign.currentCampaign?.gameSystemKey ?? '')?.adapter);
// Players see another's HP only when the campaign shows HP to players.
const showHpToPlayers = computed(() => {
  const s = campaign.currentCampaign?.settingsJson;
  if (!s) return true;
  try { return JSON.parse(s)?.combat?.showHpToPlayers ?? true; } catch { return true; }
});
const hp = computed(() => {
  if (!props.token || !adapter.value || !(canControl.value || showHpToPlayers.value)) return null;
  const v = adapter.value.getHp(tokenSheet(props.token) ?? '');
  if (!(v.max > 0)) return null;
  const pct = Math.max(0, Math.min(100, Math.round((v.current / v.max) * 100)));
  return { current: v.current, max: v.max, pct, tone: pct <= 25 ? 'low' : pct <= 50 ? 'mid' : '' };
});
// HP going down / up: the bar flashes red / green.
const flashes = useHpFlash(() => (props.token && hp.value ? { [props.token.id]: hp.value.current } : {}));
const flash = computed(() => (props.token ? flashes.value[props.token.id] : undefined));
const defense = computed(() => {
  if (!props.token || !adapter.value || !canControl.value) return null;
  const d = adapter.value.getDefense(tokenSheet(props.token) ?? '');
  return typeof d === 'number' && d > 0 ? d : null;
});

function anchorOf(e: MouseEvent) {
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top - 120 };
}

const actions = computed(() => {
  const list: { key: string; icon: string; label: string; run: (e: MouseEvent) => void }[] = [
    { key: 'sheet', icon: 'mdi-card-account-details-outline', label: t('game.tokenBar.sheet'), run: () => emit('openSheet', 'sheet') },
    { key: 'inventory', icon: 'mdi-bag-personal-outline', label: t('game.tokenBar.inventory'), run: () => emit('openSheet', 'inventory') },
    { key: 'conditions', icon: 'mdi-shield-star-outline', label: t('game.tokenBar.conditions'), run: (e) => emit('openConditions', anchorOf(e)) },
  ];
  if (props.inCombat) list.push({ key: 'hp', icon: 'mdi-heart-half-full', label: t('game.tokenBar.hp'), run: () => emit('openCombat') });
  if (props.token?.character?.wardrobeFolderId) {
    list.push({ key: 'wardrobe', icon: 'mdi-tshirt-crew-outline', label: t('game.tokenBar.wardrobe'), run: (e) => emit('openWardrobe', anchorOf(e)) });
  }
  if (props.isMJ) list.push({ key: 'remove', icon: 'mdi-delete-outline', label: t('game.tokenBar.remove'), run: () => emit('remove') });
  return list;
});

async function roll(sides: number) {
  const campaignId = campaign.currentCampaignId;
  if (!campaignId) return;
  const authorId = isOwner.value ? props.token?.character?.id ?? null : null;
  await chat.sendMessage(`${secret.value ? '/sr' : '/r'} 1d${sides}`, campaignId, authorId, null);
  diceOpen.value = false;
}
</script>

<style scoped>
.sg-tokenbar {
  max-width: 100%;
  min-width: 0;
  display: flex;
  align-items: stretch;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink);
}
.tb-who { flex: 0 1 300px; display: flex; align-items: center; gap: 12px; padding: 10px 14px; min-width: 0; }
.tb-portrait {
  width: 52px;
  height: 52px;
  flex-shrink: 0;
  border-radius: 50%;
  overflow: hidden;
  display: grid;
  place-items: center;
  border: 2px solid var(--gold);
  box-shadow: 0 0 0 3px var(--night-1);
  background: var(--night-0);
  color: var(--ink-muted);
}
.tb-portrait img { width: 100%; height: 100%; object-fit: cover; }
.tb-id { min-width: 0; }
.tb-name { font-family: var(--font-display); font-size: 1.2rem; line-height: 1.1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tb-meta { font-size: 0.6875rem; color: var(--ink-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tb-hp { display: flex; align-items: center; gap: 8px; margin-top: 6px; }
.tb-hp b { font-weight: 500; font-size: 0.75rem; white-space: nowrap; font-variant-numeric: tabular-nums; }
.hp { position: relative; width: 110px; height: 8px; border-radius: 4px; background: rgba(255, 255, 255, 0.1); overflow: hidden; }
.hp > i { display: block; width: 100%; height: 100%; transform-origin: left; transition: transform 400ms var(--sg-ease); background: linear-gradient(90deg, #16A34A, #4ADE80); }
.hp.mid > i { background: linear-gradient(90deg, #B45309, #FBBF24); }
.hp.low > i { background: linear-gradient(90deg, #991B1B, #F87171); }
.tb-conds { display: flex; gap: 4px; margin-top: 6px; }
.tb-cond { width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; border: 1.5px solid var(--c); color: var(--c); background: var(--night-0); }

.tb-def { font-size: 0.6875rem; color: var(--ink-muted); white-space: nowrap; padding-left: 8px; border-left: 1px solid var(--line-soft); }
.tb-acts { flex-shrink: 0; display: flex; align-items: center; gap: 2px; padding: 8px; border-left: 1px solid var(--line-soft); }
.tb-dice { flex-shrink: 0; position: relative; display: flex; align-items: center; padding: 0 12px; border-left: 1px solid var(--line-soft); }
.tb-dice-btn {
  height: var(--sg-btn);
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  border: 1px solid var(--line);
  border-radius: 4px;
  background: var(--night-0);
  color: var(--ink);
  font-family: var(--font-display);
  font-size: 0.95rem;
  white-space: nowrap;
  cursor: pointer;
}
.tb-dice-btn .q-icon { color: var(--gold); }
.tb-dice-btn { transition: border-color 0.12s, transform 80ms var(--sg-ease); }
.tb-dice-btn:hover:not(:disabled) { border-color: var(--gold); }
.tb-dice-btn:active:not(:disabled), .tb-die:active { transform: scale(0.94); }
.tb-dice-btn:disabled { opacity: 0.45; cursor: default; }
.tb-dice-btn:focus-visible, .tb-die:focus-visible { outline: none; box-shadow: var(--sg-focus); }
.tb-dice-pop {
  position: absolute;
  bottom: calc(100% + 10px);
  right: 0;
  z-index: 5;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.tb-dice-row { display: flex; gap: 4px; }
.tb-die {
  width: 40px;
  height: 40px;
  border: 1px solid var(--line-soft);
  border-radius: 6px;
  background: var(--night-0);
  color: var(--ink-muted);
  font: inherit;
  font-size: 0.75rem;
  cursor: pointer;
}
.tb-die { transition: border-color 0.12s, color 0.12s, transform 80ms var(--sg-ease); }
.tb-die:hover { border-color: var(--gold); color: var(--gold); }
.tb-die--d20 { border-color: var(--line); color: var(--gold); }
.tb-secret { display: inline-flex; align-items: center; gap: 8px; font-size: 0.75rem; color: var(--ink-muted); cursor: pointer; }
.tb-secret input { accent-color: #FDC800; width: 16px; height: 16px; }
.tb-dice-hint { margin: 0; font-size: 0.6875rem; color: var(--ink-muted); white-space: nowrap; }
.tb-dice-hint kbd { font: 500 0.6875rem var(--font-mono); padding: 0 4px; border: 1px solid var(--line-soft); border-radius: 3px; }
</style>
