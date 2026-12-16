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
import { tokenSheet } from 'src/game-systems/core/sheetAccess';
import { tokenLabel } from 'src/utils/tokenLabel';
import { useHpFlash } from 'src/composables/useHpFlash';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';

/**
 * Health bars of the tokens the GM marked as bosses: shown while the token is on the
 * displayed level and seen by the viewer (the GM sees them all), in combat or not.
 * Only a share of the HP, never the numbers; a name hidden on the map stays hidden.
 */
const props = defineProps<{
  tokens: TokenDto[];
  visibleTokenIds: Set<string>;
  isMJ: boolean;
}>();

const { t } = useI18n();
const campaign = CampaignStore();
const adapter = computed(() => gameSystemRegistry.get(campaign.currentCampaign?.gameSystemKey ?? '')?.adapter);

const bosses = computed(() => props.tokens
  .filter((tk) => tk.isBoss && tk.character && (props.isMJ || props.visibleTokenIds.has(tk.id)))
  .map((tk) => {
    const hp = adapter.value?.getHp(tokenSheet(tk) ?? '');
    const pct = hp && hp.max > 0 ? Math.max(0, Math.min(100, Math.round((hp.current / hp.max) * 100))) : null;
    const name = !props.isMJ && tk.character.hideNameForPlayers ? t('game.boss.unknown') : tokenLabel(tk, props.tokens);
    return { id: tk.id, name, pct };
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
