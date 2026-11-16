<template>
  <q-dialog v-model="open" persistent>
    <div class="combat-dialog combat-dialog--join">
      <div class="header-bar" />

      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-sword-cross" size="14px" />
        </div>
        <div class="header-title">{{ $t('game.combatPanel.join.title') }}</div>
        <q-btn flat round dense icon="mdi-close" color="white" size="sm" @click="open = false" />
      </div>

      <div class="dialog-body dialog-body--centered">
        <div class="row items-center justify-center q-gutter-sm">
          <q-avatar size="48px" :color="token ? avatarColor(token.character.name) : 'grey-8'">
            <img
              v-if="token?.character.mediaFileId"
              :src="mediaUrl(token.character.mediaFileId, true)"
            />
            <span v-else class="avatar-letter">{{ token?.character.name.charAt(0).toUpperCase() ?? '?' }}</span>
          </q-avatar>
          <span class="join-token-name">{{ token?.character.name }}</span>
        </div>

        <div class="dice-display">
          <span class="die-type">d{{ joinRoll?.die ?? 20 }}</span>
          <div v-if="joinRoll && joinRoll.bonus !== 0" class="dice-breakdown">
            <span class="dice-part">{{ joinRoll.roll }}</span>
            <span class="dice-op">{{ joinRoll.bonus > 0 ? '+' : '−' }}</span>
            <span class="dice-part">{{ Math.abs(joinRoll.bonus) }}</span>
            <span class="dice-op">=</span>
            <span class="dice-result">{{ joinRoll.total }}</span>
          </div>
          <span v-else class="dice-result">{{ joinRoll?.total ?? '—' }}</span>
          <span class="dice-label">{{ $t('game.combatPanel.join.initiativeLabel') }}</span>
        </div>
      </div>

      <div class="dialog-footer">
        <button class="btn-cancel" @click="open = false">{{ $t('common.cancel') }}</button>
        <q-btn
          :label="$t('game.combatPanel.joinBtn')" icon="mdi-sword"
          no-caps
          class="btn-submit"
          :disable="joiningCombat"
          :loading="joiningCombat"
          @click="onJoinCombat"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { ref, watch } from 'vue';
import { CombatStore } from 'src/stores/combat';
import { CampaignStore } from 'src/stores/campaign';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import { mediaUrl } from 'src/utils/mediaUrl';
import { avatarColor } from 'src/utils/avatarColor';
import { tokenSheet } from 'src/game-systems/core/sheetAccess';
import { useCombatRules, type InitiativeRoll } from 'src/composables/useCombatRules';

const { t: $t } = useI18n();

/** Join the fight with the selected token: the initiative is rolled when the dialog opens. */
const props = defineProps<{ token: TokenDto | null }>();
const open = defineModel<boolean>({ required: true });

const combatStore = CombatStore();
const campaignStore = CampaignStore();
const { rollInitiative } = useCombatRules();

const joinRoll = ref<InitiativeRoll | null>(null);
const joiningCombat = ref(false);

watch(open, (isOpen) => {
  if (isOpen) joinRoll.value = rollInitiative(tokenSheet(props.token) ?? '');
});

async function onJoinCombat() {
  if (!joinRoll.value || !props.token) return;
  if (!campaignStore.currentCampaignId || !combatStore.session) return;
  joiningCombat.value = true;
  try {
    await combatStore.joinWithToken(
      campaignStore.currentCampaignId,
      combatStore.session.id,
      { tokenId: props.token.id, initiative: joinRoll.value.total },
    );
    open.value = false;
  } finally {
    joiningCombat.value = false;
  }
}
</script>

<style scoped lang="scss">
@use './combat-dialog';

/* ── Join dialog internals ──────────────────────────────── */
.join-token-name {
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
}

.dice-display {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 20px 40px;
  border: 1px solid rgba(251, 191, 36, 0.35);
  border-radius: 14px;
  background: rgba(251, 191, 36, 0.06);
}

.die-type {
  font-size: 0.85rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  color: rgba(251, 191, 36, 0.55);
  background: rgba(251, 191, 36, 0.10);
  border: 1px solid rgba(251, 191, 36, 0.25);
  border-radius: 6px;
  padding: 2px 8px;
}

.dice-breakdown {
  display: flex;
  align-items: baseline;
  gap: 6px;
}

.dice-part {
  font-size: 1.6rem;
  font-weight: 700;
  line-height: 1;
  color: rgba(251, 191, 36, 0.70);
}

.dice-op {
  font-size: 1.1rem;
  font-weight: 600;
  color: rgba(251, 191, 36, 0.40);
}

.dice-result {
  font-size: 2.4rem;
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.02em;
  color: #FBBF24;
}

.dice-label {
  font-size: 10px;
  letter-spacing: 0.10em;
  text-transform: uppercase;
  color: rgba(251, 191, 36, 0.45);
}
</style>
