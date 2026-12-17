<template>
  <div class="cmp">
    <!-- The player's turn: said on every tab -->
    <Transition name="sg-banner">
      <div v-if="myTurn" class="cmp-turn" role="status">
        <q-icon name="mdi-crown" size="16px" />
        {{ t('game.companion.yourTurn') }}
      </div>
    </Transition>

    <main class="cmp-body">
      <!-- Sheet: one of the player's characters, chosen here (remembered on the device) -->
      <section v-if="tab === 'sheet'" class="cmp-sheet" :aria-label="t('game.companion.tabs.sheet')">
        <div v-if="mine.length > 1" class="cmp-pick" role="radiogroup" :aria-label="t('game.companion.chooseCharacter')">
          <button
            v-for="c in mine"
            :key="c.id"
            type="button"
            role="radio"
            class="cmp-pill"
            :class="{ 'cmp-pill--on': c.id === character?.id }"
            :aria-checked="c.id === character?.id"
            @click="pick(c.id)"
          >
            <span class="cmp-pill-face" aria-hidden="true">
              <img v-if="faceOf(c)" :src="faceOf(c)!" alt="" />
              <q-icon v-else name="mdi-account" size="16px" />
            </span>
            {{ c.name }}
          </button>
        </div>
        <CharacterSheetDialog
          v-if="character"
          :key="character.id"
          :page="true"
          :character="character"
          :token="sheetToken"
          :is-m-j="false"
          :current-user-id="currentUserId"
          :campaign-characters="characterStore.getCharacters"
          :game-system-key="campaign.currentCampaign?.gameSystemKey ?? null"
          :campaign-id="campaign.currentCampaignId"
          :in-combat="combat.hasActiveSession"
          :is-my-turn="myTurn"
          :target="null"
          class="cmp-sheet-body"
        />
        <div v-else class="cmp-empty">
          <q-icon name="mdi-account-off-outline" size="44px" />
          <p class="cmp-empty-title">{{ t('game.companion.noCharacter') }}</p>
          <p class="cmp-empty-sub">{{ t('game.companion.noCharacterSub') }}</p>
        </div>
      </section>

      <section v-else-if="tab === 'combat'" class="cmp-panel" :aria-label="t('game.companion.tabs.combat')">
        <GameBossBars v-if="bossInCombat" class="cmp-bosses" :tokens="tokens" :isMJ="false" />
        <GameCombatPanel :isMJ="false" :stageId="stageId" />
      </section>
      <section v-else-if="tab === 'chat'" class="cmp-panel cmp-panel--chat" :aria-label="t('game.companion.tabs.chat')">
        <GameChatPanel :isMJ="false" />
      </section>
      <section v-else-if="tab === 'journal'" class="cmp-panel" :aria-label="t('game.companion.tabs.journal')">
        <GameJournalPanel :isMJ="false" />
      </section>
      <section v-else class="cmp-panel" :aria-label="t('game.companion.tabs.music')">
        <GamePlaylistPanel :isMJ="false" />
      </section>
    </main>

    <!-- Dice: always at hand, above the tabs (the chat has its own dice button) -->
    <button
      v-if="tab !== 'chat'"
      type="button"
      class="cmp-dice-fab"
      :aria-label="t('game.companion.dice')"
      :disabled="diceOff"
      @click="diceOpen = true"
    >
      <q-icon name="mdi-dice-d20-outline" size="28px" />
    </button>
    <q-dialog v-model="diceOpen" position="bottom" class="cmp-dice-dialog">
      <div class="seuil-game cmp-dice-wrap">
      <div class="cmp-dice sg-surface sg-surface--gold" role="dialog" :aria-label="t('game.companion.dice')">
        <header class="cmp-dice-head">
          <q-icon name="mdi-dice-d20-outline" size="20px" />
          <span>{{ character ? t('game.companion.diceAs', { name: character.name }) : t('game.companion.dice') }}</span>
          <button type="button" class="sg-btn sg-btn--sm" :aria-label="t('common.close')" @click="diceOpen = false">
            <q-icon name="mdi-close" size="18px" />
          </button>
        </header>
        <GameDiceTray :diceOff="diceOff" @roll="roll" />
      </div>
      </div>
    </q-dialog>

    <!-- Tabs, thumb side -->
    <nav class="cmp-tabs" role="tablist" :aria-label="t('game.companion.tabsLabel')">
      <button
        v-for="tb in tabs"
        :key="tb.name"
        type="button"
        role="tab"
        class="cmp-tab"
        :class="{ 'cmp-tab--on': tab === tb.name }"
        :aria-selected="tab === tb.name"
        @click="emit('update:tab', tb.name)"
      >
        <span class="cmp-tab-icon">
          <q-icon :name="tb.icon" size="22px" />
          <span v-if="tb.badge" class="cmp-badge">{{ tb.badge > 9 ? '9+' : tb.badge }}</span>
          <span v-else-if="tb.dot" class="cmp-dot" aria-hidden="true" />
        </span>
        <span class="cmp-tab-label">{{ tb.label }}</span>
      </button>
    </nav>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { CampaignStore } from 'src/stores/campaign';
import { CharacterStore } from 'src/stores/character';
import { CombatStore } from 'src/stores/combat';
import { ChatStore } from 'src/stores/chat';
import { MapStore } from 'src/stores/map';
import { TokenStore } from 'src/stores/token';
import { useJournalSeen } from 'src/composables/useJournalSeen';
import { useCampaignPermissions } from 'src/composables/useCampaignPermissions';
import { bossTokensInCombat } from 'src/utils/bossTokens';
import { mediaUrl } from 'src/utils/mediaUrl';
import CharacterSheetDialog from 'src/components/game/CharacterSheetDialog.vue';
import GameCombatPanel from 'src/components/game/GameCombatPanel.vue';
import GameChatPanel from 'src/components/game/GameChatPanel.vue';
import GameJournalPanel from 'src/components/game/GameJournalPanel.vue';
import GamePlaylistPanel from 'src/components/game/GamePlaylistPanel.vue';
import GameBossBars from 'src/components/game/GameBossBars.vue';
import GameDiceTray from 'src/components/game/dice/GameDiceTray.vue';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';

export type CompanionTab = 'sheet' | 'combat' | 'chat' | 'journal' | 'music';

/**
 * The player's companion (no map): their sheet, the combat, chat, journal and music, with the
 * dice always at hand. Reuses the panels of the game page.
 */
const props = defineProps<{
  tab: CompanionTab;
  currentUserId: string | null;
  /** Chat messages received while the chat tab was not shown. */
  chatUnread: number;
}>();
const emit = defineEmits<{ 'update:tab': [tab: CompanionTab] }>();

const { t } = useI18n();
const campaign = CampaignStore();
const characterStore = CharacterStore();
const combat = CombatStore();
const chat = ChatStore();
const map = MapStore();
const tokenStore = TokenStore();
const { newCount } = useJournalSeen();
const { canRollDice } = useCampaignPermissions();

const stageId = computed(() => map.currentStage?.id ?? null);
const tokens = computed(() => tokenStore.getTokensByStage(map.currentStage?.id));

// The player's characters; the one shown is remembered per campaign on this device.
const mine = computed<CharacterDto[]>(() =>
  (characterStore.currentCharacters ?? []).filter((c) => !!props.currentUserId && c.owner?.id === props.currentUserId),
);
const pickKey = computed(() => `noctaris:companion-character:${campaign.currentCampaignId ?? ''}`);
const pickedId = ref<string | null>(null);
watch(pickKey, (k) => { pickedId.value = localStorage.getItem(k); }, { immediate: true });
const character = computed(() => mine.value.find((c) => c.id === pickedId.value) ?? mine.value[0] ?? null);
function pick(id: string) {
  pickedId.value = id;
  localStorage.setItem(pickKey.value, id);
}
function faceOf(c: CharacterDto): string | null {
  const id = c.mediaFileId ?? c.tokenMediaFileId;
  return id ? mediaUrl(id, true) : null;
}
// Its token on the level shown, for a token's own sheet (characters with one sheet per token).
const sheetToken = computed(() => (character.value ? tokens.value.find((tk) => tk.character?.id === character.value!.id) ?? null : null));

const myIds = computed(() => new Set(mine.value.map((c) => c.id)));
const myTurn = computed(() => {
  const active = combat.hasActiveSession ? combat.activeParticipant : null;
  return !!active?.characterId && myIds.value.has(active.characterId);
});
const bossInCombat = computed(() => combat.hasActiveSession && bossTokensInCombat(combat.orderedParticipants, tokens.value).length > 0);

const tabs = computed(() => [
  { name: 'sheet' as const, icon: 'mdi-card-account-details-outline', label: t('game.companion.tabs.sheet'), badge: 0, dot: false },
  { name: 'combat' as const, icon: 'mdi-sword-cross', label: t('game.companion.tabs.combat'), badge: 0, dot: combat.hasActiveSession },
  { name: 'chat' as const, icon: 'mdi-forum-outline', label: t('game.companion.tabs.chat'), badge: props.tab === 'chat' ? 0 : props.chatUnread, dot: false },
  { name: 'journal' as const, icon: 'mdi-book-open-page-variant-outline', label: t('game.companion.tabs.journal'), badge: newCount.value, dot: false },
  { name: 'music' as const, icon: 'mdi-music-note-outline', label: t('game.companion.tabs.music'), badge: 0, dot: false },
]);

// Dice: sent to the chat as the character shown (the server checks it is the player's).
const diceOpen = ref(false);
const diceOff = computed(() => !canRollDice());
async function roll(formula: string, secret: boolean) {
  const campaignId = campaign.currentCampaignId;
  if (!campaignId) return;
  await chat.sendMessage(`${secret ? '/sr' : '/r'} ${formula}`, campaignId, character.value?.id ?? null, null);
  diceOpen.value = false;
}
</script>

<style scoped lang="scss">
.cmp {
  position: relative;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.cmp-turn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 8px 16px;
  background: var(--gold);
  color: #111827;
  font-family: var(--font-display);
  font-size: 1rem;
  flex-shrink: 0;
}
.cmp-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.cmp-sheet, .cmp-panel {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
/* Shared panels fill the tab and scroll themselves */
.cmp-panel > :deep(:last-child) { flex: 1; min-height: 0; overflow-y: auto; }
.cmp-bosses { flex-shrink: 0; width: auto; margin: 10px 12px 0; }
.cmp-sheet-body { flex: 1; min-height: 0; overflow-y: auto; }
/* Room under the last lines for the dice button */
.cmp-sheet-body :deep(.panel-scroll), .cmp-panel:not(.cmp-panel--chat) > :deep(:last-child) { padding-bottom: 84px; }

.cmp-pick {
  display: flex;
  gap: 8px;
  padding: 10px 12px;
  overflow-x: auto;
  flex-shrink: 0;
  border-bottom: 1px solid var(--line-soft);
  scrollbar-width: none;
}
.cmp-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 4px 14px 4px 4px;
  border-radius: 22px;
  border: 1px solid var(--line-soft);
  background: var(--night-1);
  color: var(--ink-muted);
  font: inherit;
  font-size: 0.875rem;
  white-space: nowrap;
  cursor: pointer;
  &:focus-visible { outline: none; box-shadow: var(--sg-focus); }
}
.cmp-pill--on { border-color: var(--gold); color: var(--ink); background: var(--night-2); }
.cmp-pill-face {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  overflow: hidden;
  display: grid;
  place-items: center;
  background: var(--night-0);
  img { width: 100%; height: 100%; object-fit: cover; }
}

.cmp-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 24px;
  text-align: center;
  color: var(--ink-muted);
  .q-icon { color: var(--gold-line); margin-bottom: 6px; }
}
.cmp-empty-title { margin: 0; color: var(--ink); font-family: var(--font-display); font-size: 1.15rem; }
.cmp-empty-sub { margin: 0; font-size: 0.875rem; max-width: 280px; }

.cmp-dice-fab {
  position: absolute;
  right: 14px;
  bottom: calc(64px + 14px + env(safe-area-inset-bottom, 0px));
  z-index: 5;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  border: 1px solid var(--gold-line);
  background: var(--gold);
  color: #111827;
  display: grid;
  place-items: center;
  box-shadow: 0 10px 24px rgba(0, 0, 0, 0.55);
  cursor: pointer;
  transition: transform 80ms var(--sg-ease);
  &:active:not(:disabled) { transform: scale(0.94); }
  &:disabled { opacity: 0.4; cursor: default; }
  &:focus-visible { outline: none; box-shadow: var(--sg-focus); }
}

.cmp-tabs {
  display: flex;
  flex-shrink: 0;
  height: calc(64px + env(safe-area-inset-bottom, 0px));
  padding-bottom: env(safe-area-inset-bottom, 0px);
  background: var(--night-1);
  border-top: 1px solid var(--line);
}
.cmp-tab {
  flex: 1;
  min-width: 44px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  border: 0;
  background: none;
  color: var(--ink-muted);
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  &:focus-visible { outline: none; box-shadow: inset var(--sg-focus); }
}
.cmp-tab--on { color: var(--gold); }
.cmp-tab-icon { position: relative; display: grid; place-items: center; }
.cmp-badge {
  position: absolute;
  top: -6px;
  right: -12px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 9px;
  background: var(--gold);
  color: #111827;
  font-size: 0.6875rem;
  line-height: 18px;
  text-align: center;
}
.cmp-dot {
  position: absolute;
  top: -2px;
  right: -6px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--danger);
}
</style>

<style lang="scss">
/* Dice sheet: a Quasar dialog, attached to <body> */
.cmp-dice-dialog .q-dialog__inner--bottom { padding: 0; }
.cmp-dice {
  width: 100vw;
  max-width: 560px;
  border-radius: 16px 16px 0 0;
  padding: 0 0 env(safe-area-inset-bottom, 0px);
  color: var(--ink);
}
.cmp-dice-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 8px 8px 16px;
  border-bottom: 1px solid var(--line-soft);
  font-family: var(--font-display);
  font-size: 1.05rem;
  .q-icon { color: var(--gold); }
  span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
}
</style>
