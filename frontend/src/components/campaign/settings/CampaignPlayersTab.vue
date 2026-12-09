<template>
  <div class="panel-content">
    <div class="section-block">
      <div class="section-block-header">
        <div class="section-block-title">{{ $t('campaignSettings.players.inviteSection') }}</div>
        <div class="section-block-hint">{{ $t('campaignSettings.players.inviteHint') }}</div>
      </div>
      <div class="section-block-body">
        <div v-if="inviteLink" class="invite-link-row">
          <q-input
            :model-value="inviteLink"
            readonly outlined dense dark color="primary"
            class="dialog-input invite-link-input"
            :aria-label="$t('campaignSettings.players.inviteLinkLabel')"
          />
          <q-btn
            flat round dense icon="mdi-content-copy" color="purple-3" size="sm"
            :aria-label="$t('campaignSettings.players.copyTooltip')"
            @click="copyInviteLink"
          >
            <q-tooltip>{{ $t('campaignSettings.players.copyTooltip') }}</q-tooltip>
          </q-btn>
        </div>
        <q-btn
          no-caps class="btn-submit q-mt-xs"
          :icon="inviteLink ? 'mdi-refresh' : 'mdi-link-variant'"
          :label="inviteLink ? $t('campaignSettings.players.regenBtn') : $t('campaignSettings.players.generateBtn')"
          :loading="generatingInvite"
          @click="generateInviteLink"
        />
      </div>
    </div>

    <div class="section-block">
      <div class="section-block-header">
        <div class="section-block-title">{{ $t('campaignSettings.players.addSection') }}</div>
        <div class="section-block-hint">{{ $t('campaignSettings.players.addHint') }}</div>
      </div>
      <div class="section-block-body">
        <q-form @submit="addPlayer" class="row q-gutter-sm items-end">
          <div class="col">
            <q-input v-model="newPseudo" :label="$t('campaignSettings.players.pseudoLabel')" outlined dense dark color="primary" class="dialog-input" maxlength="100" />
          </div>
          <div style="min-width: 150px">
            <q-select v-model="newPlayerRole" :options="roleOptions" outlined dense dark color="primary" emit-value map-options :label="$t('campaignSettings.players.roleLabel')" class="dialog-input" />
          </div>
          <q-btn
            icon="mdi-account-plus" no-caps class="btn-add-player" type="submit"
            :loading="addingPlayer" :disable="!newPseudo.trim()"
            :aria-label="$t('campaignSettings.players.addBtn')"
          >
            <q-tooltip>{{ $t('campaignSettings.players.addBtn') }}</q-tooltip>
          </q-btn>
        </q-form>
      </div>
    </div>

    <div class="section-block">
      <div class="section-block-header">
        <div class="section-block-title">{{ $t('campaignSettings.players.listSection') }}</div>
        <div class="section-block-hint">{{ $t('campaignSettings.players.listHint') }}</div>
      </div>
      <q-list class="player-list">
        <q-item v-for="p in players" :key="p.id ?? p.pseudo ?? ''" class="player-item">
          <q-item-section avatar>
            <q-avatar size="34px" class="player-avatar" :style="p.color ? { borderColor: p.color, borderWidth: '2px', borderStyle: 'solid' } : {}">
              <q-icon name="mdi-account" size="18px" :style="p.color ? { color: p.color } : { color: 'var(--q-color-purple-3)' }" />
            </q-avatar>
          </q-item-section>
          <q-item-section>
            <q-item-label class="player-name" :style="p.color ? { color: p.color } : {}">{{ p.pseudo || $t('campaignSettings.players.unknownPlayer') }}</q-item-label>
            <q-item-label caption class="player-caption">
              {{ p.firstName }} {{ p.lastName }}
              <span v-if="p.pronouns" class="player-pronouns">· {{ p.pronouns }}</span>
            </q-item-label>
          </q-item-section>
          <q-item-section side>
            <div class="row items-center q-gutter-sm">
              <!-- debounce: one save after typing, not one request (and player list reload) per key -->
              <q-input
                :model-value="p.pronouns ?? ''"
                :placeholder="$t('campaignSettings.players.pronounsPlaceholder')"
                :aria-label="$t('campaignSettings.players.pronounsName', { name: playerName(p) })"
                outlined dense dark color="primary"
                debounce="700"
                maxlength="40"
                class="dialog-input pronouns-input"
                @update:model-value="(v) => savePlayerProfile(p.id!, p.color ?? null, v as string)"
              />
              <div class="color-picker-wrapper">
                <input
                  type="color"
                  :value="p.color ?? '#818cf8'"
                  class="native-color-picker"
                  :aria-label="$t('campaignSettings.players.colorName', { name: playerName(p) })"
                  :title="$t('campaignSettings.players.colorName', { name: playerName(p) })"
                  @change="(e) => savePlayerProfile(p.id!, (e.target as HTMLInputElement).value, p.pronouns ?? null)"
                />
                <q-icon name="mdi-palette" size="16px" class="color-picker-icon" :style="p.color ? { color: p.color } : {}" />
              </div>
              <!-- The world owner is GM of the campaign: no role to pick, cannot be removed. -->
              <span v-if="isOwner(p)" class="owner-role">{{ $t('campaignSettings.players.ownerRole') }}</span>
              <template v-else>
                <q-select
                  :model-value="p.campaignRole"
                  :options="roleOptions"
                  outlined dense dark color="primary"
                  emit-value map-options
                  :aria-label="$t('campaignSettings.players.roleName', { name: playerName(p) })"
                  class="dialog-input role-select"
                  @update:model-value="(r) => updateRole(p.id!, r)"
                />
                <q-btn
                  flat round dense icon="mdi-delete-outline" class="btn-icon-danger"
                  :aria-label="$t('campaignSettings.players.removeName', { name: playerName(p) })"
                  @click="removePlayer(p)"
                >
                  <q-tooltip>{{ $t('campaignSettings.players.removeName', { name: playerName(p) }) }}</q-tooltip>
                </q-btn>
              </template>
            </div>
          </q-item-section>
        </q-item>
        <q-item v-if="players.length === 0">
          <q-item-section class="empty-state">
            <q-icon name="mdi-account-group-outline" size="28px" class="empty-icon" />
            <div>{{ $t('campaignSettings.players.emptyList') }}</div>
          </q-item-section>
        </q-item>
      </q-list>
    </div>

    <div class="section-block">
      <div class="section-block-header">
        <div class="section-block-title">{{ $t('campaignSettings.players.permissionsSection') }}</div>
        <div class="section-block-hint">{{ $t('campaignSettings.players.permissionsHint') }}</div>
      </div>
      <div class="section-block-body">
        <div class="toggle-items">
          <div class="toggle-item">
            <q-toggle v-model="settings.permissions.playersCanMoveTokens" color="primary" :label="$t('campaignSettings.players.permMoveTokens')" />
            <div class="field-hint">{{ $t('campaignSettings.players.permMoveTokensHint') }}</div>
          </div>
          <div class="toggle-item">
            <q-toggle v-model="settings.permissions.playersCanRollDice" color="primary" :label="$t('campaignSettings.players.permRollDice')" />
            <div class="field-hint">{{ $t('campaignSettings.players.permRollDiceHint') }}</div>
          </div>
          <div class="toggle-item">
            <q-toggle v-model="settings.permissions.playersCanEditCharacters" color="primary" :label="$t('campaignSettings.players.permEditChars')" />
            <div class="field-hint">{{ $t('campaignSettings.players.permEditCharsHint') }}</div>
          </div>
        </div>
        <div class="row justify-end q-mt-sm">
          <q-btn no-caps class="btn-submit" icon="mdi-content-save-outline" :label="$t('campaignSettings.saveBtn')" :loading="savingSettings" @click="emit('save-settings')" />
        </div>
      </div>
    </div>

    <div class="section-block">
      <div class="section-block-header">
        <div class="section-block-title">{{ $t('campaignSettings.players.boardSection') }}</div>
        <div class="section-block-hint">{{ $t('campaignSettings.players.boardHint') }}</div>
      </div>
      <div class="section-block-body">
        <div class="toggle-items">
          <div class="toggle-item">
            <q-toggle v-model="settings.gameplay.tokenSnapEnabled" color="primary" :label="$t('campaignSettings.players.permGridSnap')" />
            <div class="field-hint">{{ $t('campaignSettings.players.permGridSnapHint') }}</div>
          </div>
        </div>
        <div class="row justify-end q-mt-sm">
          <q-btn no-caps class="btn-submit" icon="mdi-content-save-outline" :label="$t('campaignSettings.saveBtn')" :loading="savingSettings" @click="emit('save-settings')" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { Dialog, useQuasar } from 'quasar';
import { CampaignStore } from 'src/stores/campaign';
import type { CampaignPlayerDto } from 'src/interfaces/api/world/campaignPlayerDto';
import dialog from 'src/plugin/dialog';
import type { CampaignSettings } from 'src/interfaces/api/world/campaignSettings';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';

/** Invite link, add / edit / remove players, player permissions, board options. */
const props = defineProps<{ campaignId: string | null; savingSettings: boolean }>();
const settings = defineModel<CampaignSettings>('settings', { required: true });
const emit = defineEmits<{ 'save-settings': [] }>();

const { t } = useI18n();
const $t = t;
const $q = useQuasar();
const campaignStore = CampaignStore();

const players = computed<CampaignPlayerDto[]>(() => campaignStore.currentPlayers ?? []);

const roleOptions = computed(() => [
  { label: t('campaignSettings.players.rolePlayer'), value: 'Player' },
  { label: t('campaignSettings.players.roleGM'), value: 'GameMaster' },
  { label: t('campaignSettings.players.roleObserver'), value: 'Observer' },
]);

const isOwner = (p: CampaignPlayerDto) => p.campaignRole === 'Owner';
const playerName = (p: CampaignPlayerDto) => p.pseudo || t('campaignSettings.players.unknownPlayer');

// ── Invite link ────────────────────────────────────────────
const inviteLink = ref<string | null>(null);
const generatingInvite = ref(false);

const joinUrl = (token: string) => `${window.location.origin}/#/campaign/join/${token}`;

onMounted(async () => {
  if (!props.campaignId) return;
  await campaignStore.fetchAllPlayerInCampaign();
  const existingToken = await campaignStore.fetchInviteLink(props.campaignId);
  if (existingToken) inviteLink.value = joinUrl(existingToken);
});

async function generateInviteLink() {
  if (!props.campaignId) return;
  generatingInvite.value = true;
  try {
    const token = await campaignStore.createInviteLink(props.campaignId);
    if (token) inviteLink.value = joinUrl(token);
  } finally {
    generatingInvite.value = false;
  }
}

function copyInviteLink() {
  if (!inviteLink.value) return;
  void navigator.clipboard.writeText(inviteLink.value).then(() => {
    $q.notify({ type: 'positive', message: t('campaignSettings.players.linkCopied'), timeout: 1500 });
  });
}

// ── Players ────────────────────────────────────────────────
const newPseudo = ref('');
const newPlayerRole = ref('Player');
const addingPlayer = ref(false);

function addPlayer() {
  if (!props.campaignId || !newPseudo.value.trim()) return;
  dialog.showDialog(
    t('campaignSettings.players.addConfirmTitle'),
    t('campaignSettings.players.addConfirmMsg'),
    t('campaignSettings.players.addConfirmBtn'),
    async () => {
      if (!props.campaignId) return;
      addingPlayer.value = true;
      try {
        await campaignStore.addPlayer(props.campaignId, newPseudo.value.trim(), newPlayerRole.value);
        if (players.value.some((p) => p.pseudo === newPseudo.value.trim())) newPseudo.value = '';
      } finally {
        addingPlayer.value = false;
      }
    },
  );
}

function removePlayer(player: CampaignPlayerDto) {
  const campaignId = props.campaignId;
  if (!campaignId || !player.id) return;
  const playerId = player.id;
  Dialog.create({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('campaignSettings.players.removeConfirmTitle'),
      message: t('campaignSettings.players.removeConfirmMsg', { name: playerName(player) }),
      confirmLabel: t('campaignSettings.players.removeConfirmBtn'),
    },
  }).onOk(() => {
    void campaignStore.removePlayer(campaignId, playerId);
  });
}

async function updateRole(playerId: string, role: string) {
  if (!props.campaignId) return;
  await campaignStore.updatePlayerRole(props.campaignId, playerId, role);
}

async function savePlayerProfile(playerId: string, color: string | null, pronouns: string | null) {
  if (!props.campaignId) return;
  await campaignStore.updatePlayerProfile(props.campaignId, playerId, color || null, pronouns || null);
}
</script>

<style scoped lang="scss">
@use './settings-form';
/* Player list */
.player-list {
  :deep(.q-item) { border-bottom: 1px solid rgba(167, 139, 250, 0.08); padding: 10px 16px; }
  :deep(.q-item:last-child) { border-bottom: none; }
}
.player-avatar {
  background: rgba(99, 102, 241, 0.15);
  border: 1px solid rgba(167, 139, 250, 0.20);
}
.player-name {
  color: #EEF2FF;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  font-weight: 500;
}
.player-caption {
  color: rgba(165, 180, 252, 0.50) !important;
  font-family: 'Inter', sans-serif;
  font-size: 11px;
}
.role-select { width: 130px; }
.pronouns-input { width: 100px; }
.player-pronouns {
  color: rgba(165, 180, 252, 0.60);
  font-size: 11px;
}
.color-picker-wrapper {
  position: relative;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.native-color-picker {
  position: absolute;
  inset: 0;
  opacity: 0;
  width: 100%;
  height: 100%;
  cursor: pointer;
}
.color-picker-icon {
  color: rgba(165, 180, 252, 0.6);
  pointer-events: none;
}
.btn-icon-danger {
  color: rgba(248, 113, 113, 0.55) !important;
  &:hover { color: #F87171 !important; background: rgba(239, 68, 68, 0.10) !important; }
}
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 24px 16px;
  color: rgba(165, 180, 252, 0.35);
  font-size: 13px;
  font-style: italic;
  font-family: 'Inter', sans-serif;
  .empty-icon { opacity: 0.3; }
}

/* Buttons */
.btn-add-player {
  background: rgba(99, 102, 241, 0.15) !important;
  border: 1px solid rgba(167, 139, 250, 0.25) !important;
  color: #A78BFA !important;
  border-radius: 8px !important;
  height: 40px;
  &:hover { background: rgba(99, 102, 241, 0.25) !important; }
}
.invite-link-row {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
}
.invite-link-input {
  flex: 1;
  font-size: 11px;
}
</style>
