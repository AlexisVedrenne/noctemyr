<template>
  <div class="cmp" :class="{ 'cmp--quick': showQuick }">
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
          :target="combatTarget"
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
      <section v-else-if="tab === 'rules'" class="cmp-panel" :aria-label="t('game.companion.tabs.rules')">
        <GameRulesPanel />
      </section>
      <section v-else class="cmp-panel" :aria-label="t('game.companion.tabs.music')">
        <GamePlaylistPanel :isMJ="false" />
      </section>
    </main>

    <!-- Shortcuts, above the tabs, within reach of the thumb -->
    <QuickBar v-if="showQuick" :quick="quick" strip class="cmp-quick" />
    <!-- The chat has its own dice button -->
    <CompanionDice v-if="tab !== 'chat'" :diceOff="!canRollDice()" :authorId="character?.id ?? null" :asName="character?.name ?? null" />
    <CompanionTabs :tabs="tabs" :modelValue="tab" @update:modelValue="(n) => emit('update:tab', n as CompanionTab)" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { CampaignStore } from 'src/stores/campaign';
import { CharacterStore } from 'src/stores/character';
import { CombatStore } from 'src/stores/combat';
import { MapStore } from 'src/stores/map';
import { TokenStore } from 'src/stores/token';
import { useJournalSeen } from 'src/composables/game/useJournalSeen';
import { useCampaignPermissions } from 'src/composables/game/useCampaignPermissions';
import { useCombatTarget } from 'src/composables/game/useCombatTarget';
import { useQuickActions } from 'src/composables/game/useQuickActions';
import { useBossesInCombat } from 'src/composables/game/useBossesInCombat';
import { mediaUrl } from 'src/utils/mediaUrl';
import CharacterSheetDialog from 'src/components/game/sheet/CharacterSheetDialog.vue';
import GameCombatPanel from 'src/components/game/combat/GameCombatPanel.vue';
import GameChatPanel from 'src/components/game/chat/GameChatPanel.vue';
import GameJournalPanel from 'src/components/game/journal/GameJournalPanel.vue';
import GamePlaylistPanel from 'src/components/game/playlist/GamePlaylistPanel.vue';
import GameBossBars from 'src/components/game/hud/GameBossBars.vue';
import QuickBar from 'src/components/game/quick/QuickBar.vue';
import CompanionDice from 'src/components/companion/CompanionDice.vue';
import CompanionTabs from 'src/components/companion/CompanionTabs.vue';
import GameRulesPanel from 'src/components/game/rules/GameRulesPanel.vue';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';

export type CompanionTab = 'sheet' | 'combat' | 'chat' | 'journal' | 'rules' | 'music';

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

// Shortcuts of the character shown, on the tabs where one plays them. Target: chosen in the combat tab.
const combatTarget = useCombatTarget(() => tokens.value);
const quick = useQuickActions({
  isMJ: ref(false),
  subject: computed(() => (character.value ? { character: character.value, token: sheetToken.value } : null)),
  combatTarget,
});
const showQuick = computed(() => quick.loaded.value && (props.tab === 'sheet' || props.tab === 'combat'));

const myIds = computed(() => new Set(mine.value.map((c) => c.id)));
const myTurn = computed(() => {
  const active = combat.hasActiveSession ? combat.activeParticipant : null;
  return !!active?.characterId && myIds.value.has(active.characterId);
});
const { bossInCombat } = useBossesInCombat(() => tokens.value, () => false);

const tabs = computed(() => [
  { name: 'sheet', icon: 'mdi-card-account-details-outline', label: t('game.companion.tabs.sheet') },
  { name: 'combat', icon: 'mdi-sword-cross', label: t('game.companion.tabs.combat'), dot: combat.hasActiveSession },
  { name: 'chat', icon: 'mdi-forum-outline', label: t('game.companion.tabs.chat'), badge: props.tab === 'chat' ? 0 : props.chatUnread },
  { name: 'journal', icon: 'mdi-book-open-page-variant-outline', label: t('game.companion.tabs.journal'), badge: newCount.value },
  { name: 'rules', icon: 'mdi-script-text-outline', label: t('game.companion.tabs.rules') },
  { name: 'music', icon: 'mdi-music-note-outline', label: t('game.companion.tabs.music') },
]);
</script>

<style scoped lang="scss">
@use './companion';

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
</style>
