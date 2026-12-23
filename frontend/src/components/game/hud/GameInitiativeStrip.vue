<template>
  <div v-if="session" class="sg-init sg-surface sg-surface--gold" role="region" :aria-label="t('game.initiative.label')">
    <div class="ini-round">
      <span class="ini-kicker">{{ t('game.initiative.round') }}</span>
      <b>{{ session.roundNumber }}</b>
    </div>
    <span class="ini-sep" aria-hidden="true" />
    <ol ref="listRef" class="ini-turns">
      <!-- Gold ring of the current turn: glides to the next portrait -->
      <li v-if="activeIndex >= 0" class="ini-ring" :style="{ transform: `translateX(${activeIndex * TURN_STEP}px)` }" aria-hidden="true" />
      <li v-for="p in participants" :key="p.id">
        <button
          type="button"
          class="ini-turn"
          :class="{ 'ini-turn--now': p.id === active?.id, 'ini-turn--down': p.down }"
          :aria-current="p.id === active?.id ? 'step' : undefined"
          :aria-label="t('game.initiative.turnAria', { name: p.name, n: p.initiative })"
          @click="p.tokenId ? emit('focus', p.tokenId) : emit('openCombat')"
        >
          <span class="ini-p" :style="{ '--c': p.color }">
            <img v-if="p.portrait" :src="p.portrait" alt="" />
            <span v-else>{{ p.name.slice(0, 2).toUpperCase() }}</span>
          </span>
          <span class="ini-n">{{ p.name }}</span>
          <span class="ini-v">{{ p.initiative }}</span>
        </button>
      </li>
    </ol>
    <span class="ini-sep" aria-hidden="true" />
    <button v-if="isMJ" type="button" class="ini-next" :disabled="busy" @click="advance">
      <q-icon name="mdi-skip-next" size="18px" />{{ t('game.initiative.next') }}
    </button>
    <template v-else-if="myTurn">
      <span class="ini-yours">{{ t('game.initiative.yourTurn') }}</span>
      <button type="button" class="ini-next" :disabled="busy" @click="advance">
        <q-icon name="mdi-check" size="18px" />{{ t('game.initiative.endTurn') }}
      </button>
    </template>
    <button type="button" class="sg-btn sg-btn--sm" :aria-label="t('game.initiative.open')" @click="emit('openCombat')">
      <q-icon name="mdi-open-in-new" size="18px" />
      <q-tooltip class="sg-pop" anchor="bottom middle" self="top middle" :offset="[0, 6]">{{ t('game.initiative.open') }}</q-tooltip>
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { CombatStore } from 'src/stores/combat';
import { CampaignStore } from 'src/stores/campaign';
import { CharacterStore } from 'src/stores/character';
import { mediaUrl } from 'src/utils/mediaUrl';
import { useReducedMotion } from 'src/composables/ui/useReducedMotion';
import { useCombatRules } from 'src/composables/game/useCombatRules';

/** Turn order of the running combat, top centre of the game HUD. */
const props = defineProps<{ isMJ: boolean; currentUserId: string | null }>();
const emit = defineEmits<{ focus: [tokenId: string]; openCombat: [] }>();

const { t } = useI18n();
const combat = CombatStore();
const campaign = CampaignStore();
const characters = CharacterStore();
const { canSeeHp } = useCombatRules();
const busy = ref(false);

const session = computed(() => (combat.hasActiveSession ? combat.session : null));
const active = computed(() => combat.activeParticipant);

const participants = computed(() => combat.orderedParticipants.map((p) => {
  const character = p.characterId ? characters.currentCharacters.find((c) => c.id === p.characterId) : undefined;
  const ownerColor = campaign.currentPlayers.find((pl) => pl.id === character?.owner?.id)?.color;
  return {
    id: p.id,
    tokenId: p.tokenId ?? null,
    name: p.name,
    initiative: p.initiative,
    portrait: character?.mediaFileId ? mediaUrl(character.mediaFileId, true) : null,
    color: ownerColor ?? (character?.owner ? '#93B8F5' : '#FCA5A5'),
    // Hidden HP: a greyed portrait would tell the player the fighter is at 0.
    down: canSeeHp(p, props.isMJ) && p.maxHp > 0 && p.currentHp <= 0,
  };
}));

// One turn = 52 px wide + 6 px gap (.ini-turn, .ini-turns): the ring moves by steps.
const TURN_STEP = 58;
const listRef = ref<HTMLElement | null>(null);
const { reduced } = useReducedMotion();
const activeIndex = computed(() => participants.value.findIndex((p) => p.id === active.value?.id));
// Long fights: the list scrolls to keep the current turn in the middle.
watch(activeIndex, (i) => {
  void nextTick(() => {
    const list = listRef.value;
    if (!list || i < 0 || list.scrollWidth <= list.clientWidth) return;
    list.scrollTo({ left: i * TURN_STEP - (list.clientWidth - 52) / 2, behavior: reduced.value ? 'auto' : 'smooth' });
  });
}, { immediate: true });

// A player ends the turn of their own character (the server checks it too).
const myTurn = computed(() => {
  const a = active.value;
  if (!a?.characterId || !props.currentUserId) return false;
  return characters.currentCharacters.find((c) => c.id === a.characterId)?.owner?.id === props.currentUserId;
});

async function advance() {
  const campaignId = campaign.currentCampaignId;
  if (!campaignId || !combat.session) return;
  busy.value = true;
  try { await combat.advanceTurn(campaignId, combat.session.id); } finally { busy.value = false; }
}
</script>

<style scoped>
.sg-init {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 10px 8px 14px;
  max-width: 100%;
  font-family: var(--font-mono);
  color: var(--ink);
}
.ini-round { text-align: center; line-height: 1.1; flex-shrink: 0; }
.ini-kicker { display: block; font-size: 0.625rem; letter-spacing: 0.14em; text-transform: uppercase; color: var(--ink-muted); }
.ini-round b { font-family: var(--font-display); font-weight: 400; font-size: 1.4rem; color: var(--gold); }
.ini-sep { width: 1px; height: 36px; background: var(--line-soft); flex-shrink: 0; }
.ini-turns { position: relative; list-style: none; margin: 0; padding: 2px 0; display: flex; gap: 6px; overflow-x: auto; min-width: 0; }
.ini-ring {
  position: absolute;
  top: 0;
  left: 2px;
  width: 48px;
  height: 48px;
  border: 2px solid var(--gold);
  border-radius: 50%;
  pointer-events: none;
  transition: transform 260ms var(--sg-ease);
}
.ini-turn {
  width: 52px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 2px 0;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--ink-muted);
  cursor: pointer;
}
.ini-turn:hover { background: var(--night-2); }
.ini-turn:focus-visible { outline: none; box-shadow: var(--sg-focus); }
.ini-p {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 2px solid var(--c);
  display: grid;
  place-items: center;
  overflow: hidden;
  background: var(--night-0);
  color: var(--c);
  font-size: 0.6875rem;
}
.ini-p img { width: 100%; height: 100%; object-fit: cover; }
.ini-n { max-width: 52px; font-size: 0.625rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ini-v { font-size: 0.625rem; font-variant-numeric: tabular-nums; }
.ini-turn--now .ini-n { color: var(--gold); }
.ini-turn--down { opacity: 0.4; }
.ini-next {
  height: 36px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 12px;
  border: 0;
  border-radius: 4px;
  background: var(--gold);
  color: #111827;
  font-family: var(--font-display);
  font-size: 0.95rem;
  white-space: nowrap;
  cursor: pointer;
  box-shadow: 0 3px 0 var(--gold-line);
  flex-shrink: 0;
  transition: background 0.12s, transform 80ms var(--sg-ease);
}
.ini-next:active:not(:disabled) { transform: translateY(2px); box-shadow: 0 1px 0 var(--gold-line); }
.ini-next:hover:not(:disabled) { background: var(--gold-hover); }
.ini-next:disabled { opacity: 0.6; cursor: default; }
.ini-next:focus-visible { outline: none; box-shadow: var(--sg-focus); }
.ini-yours { font-size: 0.6875rem; letter-spacing: 0.1em; text-transform: uppercase; color: var(--gold); white-space: nowrap; }
</style>
