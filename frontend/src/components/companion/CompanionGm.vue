<template>
  <div class="cmp">
    <main class="cmp-body">
      <!-- Party: the players' characters; a tap opens the sheet -->
      <section v-if="tab === 'party'" class="cmp-sheet" :aria-label="t('game.companion.tabs.party')">
        <template v-if="opened">
          <header class="cmp-back">
            <button type="button" class="sg-btn" :aria-label="t('game.companion.backToParty')" @click="sheetLayer.close()">
              <q-icon name="mdi-arrow-left" size="20px" />
            </button>
            <span>{{ t('game.companion.tabs.party') }}</span>
          </header>
          <CharacterSheetDialog
            :key="opened.key"
            :page="true"
            :character="opened.character"
            :token="opened.token"
            :is-m-j="true"
            :current-user-id="currentUserId"
            :campaign-characters="characterStore.getCharacters"
            :game-system-key="campaign.currentCampaign?.gameSystemKey ?? null"
            :campaign-id="campaign.currentCampaignId"
            :in-combat="combat.hasActiveSession"
            :target="null"
            class="cmp-sheet-body"
          />
        </template>
        <!-- Tokens of the players' level by character type, then the players' characters elsewhere -->
        <div v-else-if="groups.length" class="cmp-party">
          <section v-for="g in groups" :key="g.id" class="cmp-group" :class="{ 'cmp-group--away': g.elsewhere }">
            <button type="button" class="cmp-group-head" :aria-expanded="isOpen(g)" @click="toggleGroup(g)">
              <q-icon :name="isOpen(g) ? 'mdi-chevron-down' : 'mdi-chevron-right'" size="20px" />
              <span class="cmp-group-name">{{ g.name }}</span>
              <span class="cmp-group-count">{{ g.rows.length }}</span>
            </button>
            <ul v-if="isOpen(g)" class="cmp-group-list" role="list">
              <li v-for="m in g.rows" :key="m.key">
                <button type="button" class="cmp-member" :aria-label="t('game.companion.openSheet', { name: m.label })" @click="sheetLayer.open(m.key)">
                  <span class="cmp-face" aria-hidden="true">
                    <img v-if="m.face" :src="m.face" alt="" />
                    <q-icon v-else name="mdi-account" size="20px" />
                  </span>
                  <span class="cmp-member-text">
                    <span class="cmp-member-name">{{ m.label }}</span>
                    <span v-if="m.player || m.conditions.length" class="cmp-member-meta">
                      <template v-if="m.player">
                        <span class="cmp-online" :class="{ 'cmp-online--on': m.online }" />
                        {{ m.player }}
                      </template>
                      <q-icon v-for="c in m.conditions" :key="c.id" :name="c.conditionDefinition.iconMdi" :style="{ color: c.conditionDefinition.color }" size="14px" :aria-label="conditionLabel(c.conditionDefinition)" />
                    </span>
                    <span v-if="m.hp" class="cmp-hp">
                      <span class="cmp-hp-bar" :class="m.hp.tone"><i :style="{ transform: `scaleX(${m.hp.pct / 100})` }" /></span>
                      <b>{{ m.hp.current }} / {{ m.hp.max }}</b>
                    </span>
                  </span>
                  <q-icon name="mdi-chevron-right" size="20px" class="cmp-chev" />
                </button>
              </li>
            </ul>
          </section>
        </div>
        <div v-else class="cmp-empty">
          <q-icon name="mdi-account-group-outline" size="44px" />
          <p class="cmp-empty-title">{{ t('game.companion.noParty') }}</p>
          <p class="cmp-empty-sub">{{ t('game.companion.noPartySub') }}</p>
        </div>
      </section>

      <section v-else-if="tab === 'combat'" class="cmp-panel" :aria-label="t('game.companion.tabs.combat')">
        <GameBossBars v-if="bossInCombat" class="cmp-bosses" :tokens="tokens" :isMJ="true" />
        <GameCombatPanel :isMJ="true" :stageId="stageId" />
      </section>

      <!-- Levels: send the players somewhere (creating / setting up maps stays on a computer) -->
      <section v-else-if="tab === 'levels'" class="cmp-panel" :aria-label="t('game.companion.tabs.levels')">
        <div class="cmp-levels">
          <div v-for="m in maps" :key="m.id" class="cmp-map">
            <h3 class="cmp-map-name">{{ m.name }}</h3>
            <div v-for="s in m.stages" :key="s.id" class="cmp-level" :class="{ 'cmp-level--here': s.id === map.activatedStageId }">
              <q-icon name="mdi-layers-outline" size="18px" />
              <span class="cmp-level-name">{{ s.name }}</span>
              <span v-if="s.id === map.activatedStageId" class="cmp-here">{{ t('game.toolbar.playersHere') }}</span>
              <button v-else type="button" class="cmp-send" :disabled="sending" @click="sendPlayers(m.id, s.id, s.level ?? 0)">
                {{ t('game.toolbar.sendPlayersHere') }}
              </button>
            </div>
          </div>
          <div v-if="!maps.length" class="cmp-empty">
            <q-icon name="mdi-map-outline" size="44px" />
            <p class="cmp-empty-title">{{ t('game.companion.noMaps') }}</p>
          </div>
        </div>
      </section>
      <section v-else-if="tab === 'chat'" class="cmp-panel cmp-panel--chat" :aria-label="t('game.companion.tabs.chat')">
        <GameChatPanel :isMJ="true" />
      </section>
      <section v-else-if="tab === 'journal'" class="cmp-panel" :aria-label="t('game.companion.tabs.journal')">
        <GameJournalPanel :isMJ="true" />
      </section>
      <section v-else-if="tab === 'rules'" class="cmp-panel" :aria-label="t('game.companion.tabs.rules')">
        <GameRulesPanel />
      </section>
      <section v-else class="cmp-panel" :aria-label="t('game.companion.tabs.music')">
        <GamePlaylistPanel :isMJ="true" />
      </section>
    </main>

    <!-- GM dice: secret at first, as the GM (the chat has its own button) -->
    <CompanionDice v-if="tab !== 'chat'" :secretByDefault="true" :authorId="null" />
    <CompanionTabs :tabs="tabs" :modelValue="tab" @update:modelValue="(n) => emit('update:tab', n as CompanionGmTab)" />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { conditionLabel } from 'src/utils/conditionDisplay';
import { CampaignStore } from 'src/stores/campaign';
import { CharacterStore } from 'src/stores/character';
import { CombatStore } from 'src/stores/combat';
import { MapStore } from 'src/stores/map';
import { TokenStore } from 'src/stores/token';
import { CharacterTypeStore } from 'src/stores/characterType';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import { useCollapsedFolders } from 'src/composables/ui/useCollapsedFolders';
import { useBackLayer } from 'src/composables/game/useBackLayer';
import { tokenLabels } from 'src/utils/tokenLabel';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';
import { readSheet } from 'src/game-systems/core/sheetAccess';
import { bossTokensInCombat } from 'src/utils/bossTokens';
import { mediaUrl } from 'src/utils/mediaUrl';
import CharacterSheetDialog from 'src/components/game/sheet/CharacterSheetDialog.vue';
import GameCombatPanel from 'src/components/game/combat/GameCombatPanel.vue';
import GameChatPanel from 'src/components/game/chat/GameChatPanel.vue';
import GameJournalPanel from 'src/components/game/journal/GameJournalPanel.vue';
import GamePlaylistPanel from 'src/components/game/playlist/GamePlaylistPanel.vue';
import GameBossBars from 'src/components/game/hud/GameBossBars.vue';
import CompanionDice from 'src/components/companion/CompanionDice.vue';
import CompanionTabs from 'src/components/companion/CompanionTabs.vue';
import GameRulesPanel from 'src/components/game/rules/GameRulesPanel.vue';

export type CompanionGmTab = 'party' | 'combat' | 'levels' | 'chat' | 'journal' | 'rules' | 'music';

/**
 * The GM's companion (no map): the tokens of the players' level by type, with their HP and sheets, the full combat, sending the
 * players to a level, chat, journal and music. Reuses the panels of the game page.
 */
const props = defineProps<{
  tab: CompanionGmTab;
  currentUserId: string | null;
  chatUnread: number;
}>();
const emit = defineEmits<{ 'update:tab': [tab: CompanionGmTab] }>();

const { t } = useI18n();
const campaign = CampaignStore();
const characterStore = CharacterStore();
const combat = CombatStore();
const map = MapStore();
const tokenStore = TokenStore();
const typeStore = CharacterTypeStore();

const stageId = computed(() => map.currentStage?.id ?? null);
const tokens = computed(() => tokenStore.getTokensByStage(map.currentStage?.id));
const bossInCombat = computed(() => combat.hasActiveSession && bossTokensInCombat(combat.orderedParticipants, tokens.value).length > 0);

// Party: every token of the players' level, one line each ("Gobelin 2"), grouped by character
// type (types holding a player's character first, then the campaign's order); then the players'
// characters that have no token there.
const adapter = computed(() => gameSystemRegistry.get(campaign.currentCampaign?.gameSystemKey ?? '')?.adapter);
const labels = computed(() => tokenLabels(tokens.value));
const byId = computed(() => new Map((characterStore.currentCharacters ?? []).map((c) => [c.id, c])));
const isPlayers = (c: CharacterDto) => !!c.owner && c.owner.id !== props.currentUserId;
function rowOf(c: CharacterDto, token: TokenDto | null) {
  const v = adapter.value?.getHp(readSheet({ characterId: c.id, tokenId: token?.id ?? null }) ?? '');
  const pct = v && v.max > 0 ? Math.max(0, Math.min(100, Math.round((v.current / v.max) * 100))) : 0;
  const faceId = c.mediaFileId ?? c.tokenMediaFileId;
  return {
    key: token?.id ?? `c:${c.id}`,
    character: c,
    token,
    label: token ? labels.value.get(token.id) ?? c.name : c.name,
    face: faceId ? mediaUrl(faceId, true) : null,
    player: isPlayers(c) ? c.owner?.pseudo ?? null : null,
    online: !!c.owner?.id && campaign.connectedUserIds.includes(c.owner.id),
    conditions: token?.conditions ?? [],
    hp: v && v.max > 0 ? { current: v.current, max: v.max, pct, tone: pct <= 25 ? 'low' : pct <= 50 ? 'mid' : '' } : null,
  };
}
type PartyRow = ReturnType<typeof rowOf>;
interface PartyGroup { id: string; name: string; rows: PartyRow[]; elsewhere: boolean }
const NO_TYPE = 'none';
const byLabel = (a: PartyRow, b: PartyRow) => a.label.localeCompare(b.label, undefined, { numeric: true });
const groups = computed<PartyGroup[]>(() => {
  const found = new Map<string, PartyGroup>();
  for (const tk of tokens.value) {
    const c = tk.character ? byId.value.get(tk.character.id) : undefined;
    if (!c) continue;
    const id = c.type?.id ?? NO_TYPE;
    let g = found.get(id);
    if (!g) {
      g = { id, name: c.type?.name ?? t('game.companion.noType'), rows: [], elsewhere: false };
      found.set(id, g);
    }
    g.rows.push(rowOf(c, tk));
  }
  const order = typeStore.campaignTypes.map((ty) => ty.id);
  const hasPlayer = (g: PartyGroup) => g.rows.some((r) => !!r.player);
  const rank = (id: string) => {
    const i = order.indexOf(id);
    return i >= 0 ? i : order.length + (id === NO_TYPE ? 1 : 0);
  };
  const list = [...found.values()]
    .sort((a, b) => Number(hasPlayer(b)) - Number(hasPlayer(a)) || rank(a.id) - rank(b.id) || a.name.localeCompare(b.name))
    .map((g) => ({ ...g, rows: g.rows.sort(byLabel) }));
  const here = new Set(tokens.value.map((tk) => tk.character?.id));
  const away = (characterStore.currentCharacters ?? []).filter((c) => isPlayers(c) && !here.has(c.id)).map((c) => rowOf(c, null)).sort(byLabel);
  if (away.length) list.push({ id: 'elsewhere', name: t('game.companion.elsewhere'), rows: away, elsewhere: true });
  return list;
});
// Closed type groups remembered on this device; "not on this level" starts closed each visit.
const { collapsed } = useCollapsedFolders(() => campaign.currentCampaignId, 'companion-party');
const awayOpen = ref(false);
const isOpen = (g: PartyGroup) => (g.elsewhere ? awayOpen.value : !collapsed.value.has(g.id));
function toggleGroup(g: PartyGroup) {
  if (g.elsewhere) {
    awayOpen.value = !awayOpen.value;
    return;
  }
  const next = new Set(collapsed.value);
  if (next.has(g.id)) next.delete(g.id);
  else next.add(g.id);
  collapsed.value = next;
}
// The opened sheet lives in the address (?sheet=<token or c:character>): the back gesture closes it.
const sheetLayer = useBackLayer('sheet');
const opened = computed(() => groups.value.flatMap((g) => g.rows).find((r) => r.key === sheetLayer.value.value) ?? null);

// Levels: maps in their order, levels from the top floor down (as on the computer).
const maps = computed(() => map.maps.map((m) => ({
  id: m.id,
  name: m.name,
  stages: [...(m.stages ?? [])].sort((a, b) => (b.level ?? 0) - (a.level ?? 0)),
})));
const sending = ref(false);
async function sendPlayers(mapId: string, levelId: string, level: number) {
  sending.value = true;
  try {
    await map.activateStageForAll(levelId);
    // The GM follows: a fight started from here takes place on that level.
    map.$patch({ currentMapId: mapId, currentStageLevel: level });
  } finally {
    sending.value = false;
  }
}

const tabs = computed(() => [
  { name: 'party', icon: 'mdi-account-group-outline', label: t('game.companion.tabs.party') },
  { name: 'combat', icon: 'mdi-sword-cross', label: t('game.companion.tabs.combat'), dot: combat.hasActiveSession },
  { name: 'levels', icon: 'mdi-layers-outline', label: t('game.companion.tabs.levels') },
  { name: 'chat', icon: 'mdi-forum-outline', label: t('game.companion.tabs.chat'), badge: props.tab === 'chat' ? 0 : props.chatUnread },
  { name: 'journal', icon: 'mdi-book-open-page-variant-outline', label: t('game.companion.tabs.journal') },
  { name: 'rules', icon: 'mdi-script-text-outline', label: t('game.companion.tabs.rules') },
  { name: 'music', icon: 'mdi-music-note-outline', label: t('game.companion.tabs.music') },
]);
</script>

<style scoped lang="scss">
@use './companion';

.cmp-back {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px 6px 6px;
  border-bottom: 1px solid var(--line-soft);
  flex-shrink: 0;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  color: var(--ink-muted);
  .sg-btn { width: 44px; height: 44px; }
}

.cmp-party { padding: 4px 12px 84px; overflow-y: auto; flex: 1; }
.cmp-group { margin-bottom: 6px; }
.cmp-group-list { list-style: none; margin: 0; padding: 0; }
.cmp-group-head {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 4px;
  border: 0;
  background: none;
  color: var(--gold);
  font-family: var(--font-display);
  font-size: 1.05rem;
  text-align: left;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  &:focus-visible { outline: none; box-shadow: var(--sg-focus); border-radius: 6px; }
}
.cmp-group-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cmp-group-count { font-family: var(--font-mono); font-size: 0.75rem; color: var(--ink-muted); }
.cmp-group--away .cmp-group-head { color: var(--ink-muted); }
.cmp-member {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 64px;
  padding: 10px 8px 10px 10px;
  margin-bottom: 8px;
  border: 1px solid var(--line-soft);
  border-radius: 10px;
  background: var(--night-1);
  color: var(--ink);
  font: inherit;
  text-align: left;
  cursor: pointer;
  &:focus-visible { outline: none; box-shadow: var(--sg-focus); }
  &:active { background: var(--night-2); }
}
.cmp-face {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  overflow: hidden;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border: 1px solid var(--line);
  background: var(--night-0);
  img { width: 100%; height: 100%; object-fit: cover; }
}
.cmp-member-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.cmp-member-name { font-family: var(--font-display); font-size: 1.05rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cmp-member-meta { display: flex; align-items: center; gap: 6px; font-family: var(--font-mono); font-size: 0.6875rem; color: var(--ink-muted); }
.cmp-online { width: 7px; height: 7px; border-radius: 50%; background: var(--ink-muted); opacity: 0.5; }
.cmp-online--on { background: var(--ok); opacity: 1; }
.cmp-hp { display: flex; align-items: center; gap: 8px; font-family: var(--font-mono); font-size: 0.75rem; }
.cmp-hp-bar { position: relative; flex: 1; max-width: 160px; height: 8px; border-radius: 4px; background: rgba(255, 255, 255, 0.1); overflow: hidden; }
.cmp-hp-bar > i { display: block; width: 100%; height: 100%; transform-origin: left; transition: transform 400ms var(--sg-ease); background: linear-gradient(90deg, #16A34A, #4ADE80); }
.cmp-hp-bar.mid > i { background: linear-gradient(90deg, #B45309, #FBBF24); }
.cmp-hp-bar.low > i { background: linear-gradient(90deg, #991B1B, #F87171); }
.cmp-chev { color: var(--ink-muted); flex-shrink: 0; }

.cmp-levels { padding: 12px 12px 84px; }
.cmp-map { margin-bottom: 18px; }
.cmp-map-name { margin: 0 0 8px; font-family: var(--font-display); font-weight: 400; font-size: 1.1rem; color: var(--ink); }
.cmp-level {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 56px;
  padding: 6px 6px 6px 12px;
  margin-bottom: 6px;
  border: 1px solid var(--line-soft);
  border-radius: 10px;
  background: var(--night-1);
  .q-icon { color: var(--gold); flex-shrink: 0; }
}
.cmp-level--here { border-color: var(--gold); }
.cmp-level-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cmp-here {
  padding: 4px 10px;
  border-radius: 4px;
  background: var(--gold);
  color: #111827;
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  text-transform: uppercase;
  white-space: nowrap;
}
.cmp-send {
  min-height: 44px;
  padding: 0 12px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: var(--night-0);
  color: var(--ink);
  font-family: var(--font-mono);
  font-size: 0.75rem;
  cursor: pointer;
  &:disabled { opacity: 0.5; }
  &:focus-visible { outline: none; box-shadow: var(--sg-focus); }
}
</style>
