<template>
  <!-- Boss health bars: one line per boss on this level that the viewer can see -->
  <div class="sg-bosses" role="group" :aria-label="t('game.boss.label')">
    <TransitionGroup name="sg-banner">
      <div v-for="b in bosses" :key="b.id" class="sg-boss" :class="{ 'sg-boss--down': b.pct === 0 }">
        <div class="sg-boss-name">
          <q-icon name="mdi-crown" size="14px" aria-hidden="true" />
          <span>{{ b.name }}</span>
        </div>
        <div
          v-if="b.pct !== null"
          class="sg-boss-bar hp"
          :class="flashes[b.id] ? `hp--${flashes[b.id]}` : ''"
          role="meter"
          :aria-label="t('game.boss.hp', { name: b.name })"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-valuenow="b.pct"
        >
          <i :style="{ transform: `scaleX(${b.pct / 100})` }" />
        </div>
      </div>
    </TransitionGroup>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { CampaignStore } from 'src/stores/campaign';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';
import { publicSheet, tokenSheet } from 'src/game-systems/core/sheetAccess';
import { tokenLabel } from 'src/utils/tokenLabel';
import { useHpFlash } from 'src/composables/game/useHpFlash';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import { useBossesInCombat, type BossInCombat } from 'src/composables/game/useBossesInCombat';

/**
 * Health bars of the boss characters' tokens (character config, General) taking part in the
 * running combat, in turn order, one per token, seen or not. Only a share of the HP, never
 * the numbers; a name hidden on the map stays hidden; at 0 HP the bar stays, empty.
 */
const props = defineProps<{
  /** Tokens of the displayed level. */
  tokens: TokenDto[];
  isMJ: boolean;
}>();

const { t } = useI18n();
const campaign = CampaignStore();
const adapter = computed(() => gameSystemRegistry.get(campaign.currentCampaign?.gameSystemKey ?? '')?.adapter);

const share = (current: number, max: number) => (max > 0 ? Math.max(0, Math.min(100, Math.round((current / max) * 100))) : null);
function hpPercent({ token: tk, participant: p }: BossInCombat): number | null {
  // Out of the player's sight: the fight says it.
  if (!tk) return p.hpPercent ?? share(p.currentHp, p.maxHp);
  // A player does not have the sheet: the server gives the share.
  const known = publicSheet(tk);
  if (known) return known.hpPercent ?? null;
  const hp = adapter.value?.getHp(tokenSheet(tk) ?? '');
  return hp ? share(hp.current, hp.max) : null;
}

const { bosses: fighting } = useBossesInCombat(() => props.tokens, () => props.isMJ);
const bosses = computed(() => fighting.value.map((b) => {
  const hidden = !props.isMJ && b.character.hideNameForPlayers;
  const name = hidden ? t('game.boss.unknown') : b.token ? tokenLabel(b.token, props.tokens) : b.participant.name;
  return { id: b.id, name, pct: hpPercent(b) };
}));

// Hit / heal: the bar flashes red / green.
const flashes = useHpFlash(() => Object.fromEntries(bosses.value.map((b) => [b.id, b.pct])));
</script>

<style scoped lang="scss">
.sg-bosses {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: min(520px, 100%);
  pointer-events: none;
}
.sg-boss {
  width: 100%;
  padding: 6px 14px 8px;
  border-radius: 8px;
  border: 1px solid var(--gold-line);
  background: var(--sg-surface);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.5);
}
.sg-boss-name {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  margin-bottom: 5px;
  color: var(--ink);
  font-family: var(--font-display);
  font-size: 1rem;
  letter-spacing: 0.02em;
  span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .q-icon { color: var(--gold); flex-shrink: 0; }
}
.sg-boss--down .sg-boss-name { color: var(--ink-muted); text-decoration: line-through; }
.hp { position: relative; width: 100%; height: 10px; border-radius: 5px; background: rgba(255, 255, 255, 0.1); overflow: hidden; }
.hp > i { display: block; width: 100%; height: 100%; transform-origin: left; transition: transform 400ms var(--sg-ease); background: linear-gradient(90deg, #991B1B, #DC2626 60%, #F87171); }
</style>
