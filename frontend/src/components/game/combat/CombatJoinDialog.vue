<template>
  <q-dialog v-model="open" persistent>
    <div class="seuil-dialog seuil-dialog--narrow cb-join" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead
        :title="t('game.combatPanel.join.title')"
        :subtitle="name"
        icon="mdi-sword-cross"
        :title-id="titleId"
        @close="open = false"
      />

      <div class="seuil-dialog-body cb-join-body">
        <CombatPortrait :character="token?.character ?? null" :name="token?.character.name ?? '?'" :size="64" />

        <!-- Rolled by the server, shown once it answers -->
        <div class="cb-dice" :class="{ 'cb-dice--rolled': roll }" role="status">
          <span class="cb-die">d{{ roll?.die ?? die }}</span>
          <div v-if="roll && roll.bonus !== 0" class="cb-breakdown">
            <span class="cb-part">{{ roll.roll }}</span>
            <span class="cb-op">{{ roll.bonus > 0 ? '+' : '−' }}</span>
            <span class="cb-part">{{ Math.abs(roll.bonus) }}</span>
            <span class="cb-op">=</span>
            <span class="cb-total">{{ roll.total }}</span>
          </div>
          <span v-else class="cb-total">{{ roll?.total ?? '?' }}</span>
          <span class="cb-label">{{ t('game.combatPanel.join.initiativeLabel') }}</span>
        </div>
        <p v-if="!roll" class="seuil-dialog-hint cb-center">{{ t('game.combatPanel.join.hint') }}</p>

        <div v-if="error" class="dialog-error" role="alert">
          <q-icon name="mdi-alert-circle-outline" size="16px" />
          <span>{{ error }}</span>
        </div>
      </div>

      <div class="seuil-dialog-foot">
        <template v-if="!roll">
          <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('common.cancel')" @click="open = false" />
          <q-btn
            unelevated no-caps class="seuil-dialog-ok" icon="mdi-dice-d20"
            :label="t('game.combatPanel.joinBtn')"
            :loading="joining"
            @click="onJoinCombat"
          />
        </template>
        <q-btn
          v-else
          unelevated no-caps autofocus class="seuil-dialog-ok"
          :label="t('game.combatPanel.join.close')"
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
import { tokenLabel } from 'src/utils/tokenLabel';
import { apiErrorMessage } from 'src/plugin/apiError';
import { gameSystemRegistry } from 'src/game-systems/core/GameSystemRegistry';
import { useEscapeToCancel } from 'src/composables/ui/useEscapeToCancel';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';
import CombatPortrait from './CombatPortrait.vue';

const { t } = useI18n();

/** The selected token enters the fight: the server rolls its initiative, shown here once rolled. */
const props = defineProps<{ token: TokenDto | null }>();
const open = defineModel<boolean>({ required: true });

const titleId = `cb-join-${Math.random().toString(36).slice(2, 8)}`;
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

// Mounted with the panel even when closed: takes the key only while open (otherwise Escape is lost for the whole page).
useEscapeToCancel(() => { if (!joining.value) open.value = false; }, () => !open.value);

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

<style scoped>
.cb-join-body { align-items: center; gap: 18px; padding-top: 24px; }
.cb-center { text-align: center; }
.cb-dice {
  min-width: 200px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 18px 32px;
  border: 1px solid var(--sd-gold-line);
  border-radius: 8px;
  background: rgba(4, 8, 15, 0.5);
  font-family: var(--sd-mono);
  font-variant-numeric: tabular-nums;
}
.cb-die { padding: 1px 8px; border: 1px solid var(--sd-gold-line); border-radius: 4px; font-size: 0.75rem; letter-spacing: 0.06em; color: var(--sd-gold); }
.cb-breakdown { display: flex; align-items: baseline; gap: 6px; }
.cb-part { font-size: 1.5rem; color: var(--sd-ink); }
.cb-op { font-size: 1.1rem; color: var(--sd-ink-muted); }
.cb-total { font-family: var(--sd-display); font-size: 2.6rem; line-height: 1; color: var(--sd-ink-muted); }
.cb-dice--rolled .cb-total { color: var(--sd-gold); animation: cb-land 420ms cubic-bezier(0.2, 0.8, 0.2, 1) backwards; }
.cb-label { font-size: 0.6875rem; letter-spacing: 0.14em; text-transform: uppercase; color: var(--sd-ink-muted); }
@keyframes cb-land { from { opacity: 0; transform: scale(1.6); } }
html.reduce-motion .cb-dice--rolled .cb-total { animation: none; }
</style>
