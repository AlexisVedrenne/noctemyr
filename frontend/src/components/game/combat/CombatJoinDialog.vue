<template>
  <q-dialog v-model="open" persistent>
    <div class="combat-dialog combat-dialog--join">
      <div class="header-bar" />
      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-sword-cross" size="14px" />
        </div>
        <div class="header-title">{{ $t('game.combatPanel.join.title') }}</div>
        <q-btn flat round dense icon="mdi-close" color="white" size="sm" :aria-label="$t('common.close')" @click="open = false" />
      </div>

      <div class="dialog-body dialog-body--centered">
        <div class="row items-center justify-center q-gutter-sm">
          <q-avatar size="48px" :color="token ? avatarColor(token.character.name) : 'grey-8'">
            <img
              v-if="token?.character.mediaFileId"
              :src="mediaUrl(token.character.mediaFileId, true)"
              alt=""
            />
            <span v-else class="avatar-letter">{{ token?.character.name.charAt(0).toUpperCase() ?? '?' }}</span>
          </q-avatar>
          <span class="join-token-name">{{ name }}</span>
        </div>

        <div class="dice-display" role="status">
          <span class="die-type">d{{ roll?.die ?? die }}</span>
          <div v-if="roll && roll.bonus !== 0" class="dice-breakdown">
            <span class="dice-part">{{ roll.roll }}</span>
            <span class="dice-op">{{ roll.bonus > 0 ? '+' : '−' }}</span>
            <span class="dice-part">{{ Math.abs(roll.bonus) }}</span>
            <span class="dice-op">=</span>
            <span class="dice-result">{{ roll.total }}</span>
          </div>
          <span v-else class="dice-result">{{ roll?.total ?? '?' }}</span>
          <span class="dice-label">{{ $t('game.combatPanel.join.initiativeLabel') }}</span>
        </div>
        <div v-if="!roll" class="join-hint">{{ $t('game.combatPanel.join.hint') }}</div>

        <div v-if="error" class="dialog-error" role="alert">
          <q-icon name="mdi-alert-circle-outline" size="16px" />
          <span>{{ error }}</span>
        </div>
      </div>

      <div class="dialog-footer">
        <template v-if="!roll">
          <button type="button" class="btn-cancel" @click="open = false">{{ $t('common.cancel') }}</button>
          <q-btn
            :label="$t('game.combatPanel.joinBtn')" icon="mdi-dice-d20"
            no-caps
            class="btn-submit"
            :loading="joining"
            @click="onJoinCombat"
          />
        </template>
        <q-btn
          v-else
          :label="$t('game.combatPanel.join.close')"
          no-caps autofocus
          class="btn-submit"
          @click="open = false"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { computed, ref, watch } from 'vue';
import { CombatStore } from 'src/stores/combat';
import { CampaignStore } from 'src/stores/campaign';
import { TokenStore } from 'src/stores/token';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { InitiativeRollDto } from 'src/interfaces/api/combat/joinCombatDto';
import { mediaUrl } from 'src/utils/mediaUrl';
import { avatarColor } from 'src/utils/avatarColor';
import { tokenLabel } from 'src/utils/tokenLabel';
import { apiErrorMessage } from 'src/plugin/apiError';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';
import { useEscapeToCancel } from 'src/composables/useEscapeToCancel';

const { t: $t } = useI18n();

/** The selected token enters the fight: the server rolls its initiative, shown here once rolled. */
const props = defineProps<{ token: TokenDto | null }>();
const open = defineModel<boolean>({ required: true });

const combatStore = CombatStore();
const campaignStore = CampaignStore();
const tokenStore = TokenStore();

const roll = ref<InitiativeRollDto | null>(null);
const error = ref('');
const joining = ref(false);

const name = computed(() => (props.token ? tokenLabel(props.token, tokenStore.getTokensByStage(props.token.stageId)) : ''));
const die = computed(() => gameSystemRegistry.get(campaignStore.currentCampaign?.gameSystemKey ?? '')?.adapter?.getInitiativeDie?.() ?? 20);

watch(open, (isOpen) => {
  if (!isOpen) return;
  roll.value = null;
  error.value = '';
});

useEscapeToCancel(() => { if (open.value && !joining.value) open.value = false; });

/** Asks the server to roll; a refusal or a failure stays in the dialog. */
async function onJoinCombat() {
  if (!props.token || !campaignStore.currentCampaignId || !combatStore.session) return;
  error.value = '';
  joining.value = true;
  try {
    roll.value = await combatStore.joinWithToken(campaignStore.currentCampaignId, combatStore.session.id, { tokenId: props.token.id });
  } catch (e: unknown) {
    error.value = apiErrorMessage(e);
  } finally {
    joining.value = false;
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
