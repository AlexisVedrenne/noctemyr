<template>
  <q-dialog ref="dialogRef" persistent maximized-mobile>
    <div class="campaign-settings-dialog">
      <div class="header-bar" />

      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-cog-outline" size="16px" />
        </div>
        <div class="header-info">
          <div class="header-title">{{ $t('campaignSettings.title') }}</div>
          <div class="header-subtitle">{{ name || $t('campaignSettings.defaultName') }}</div>
        </div>
        <q-btn flat round dense icon="mdi-close" color="purple-3" size="sm" @click="dialogRef?.hide()" />
      </div>

      <div class="dialog-tabs">
        <q-tabs v-model="tab" dense align="left" active-color="primary" indicator-color="primary" no-caps>
          <q-tab name="general" icon="mdi-tune-variant" :label="$t('campaignSettings.tabs.general')" />
          <q-tab name="players" icon="mdi-account-group-outline" :label="$t('campaignSettings.tabs.players')" />
          <q-tab name="system" icon="mdi-cog-outline" :label="$t('campaignSettings.tabs.system')" />
          <q-tab name="combat" icon="mdi-shield-sword-outline" :label="$t('campaignSettings.tabs.combat')" />
        </q-tabs>
      </div>

      <div class="panels-wrapper">
        <q-tab-panels v-model="tab" animated keep-alive>

          <!-- GÉNÉRAL -->
          <q-tab-panel name="general">
            <div class="panel-content">
              <div class="section-block">
                <div class="section-block-header">
                  <div class="section-block-title">{{ $t('campaignSettings.general.sectionTitle') }}</div>
                  <div class="section-block-hint">{{ $t('campaignSettings.general.sectionHint') }}</div>
                </div>
                <div class="section-block-body">
                  <div class="form-section">
                    <div class="field-label">{{ $t('campaignSettings.general.coverLabel') }}</div>
                    <MediaUploader
                      ref="mediaUploaderRef"
                      entityType="Campaign"
                      :mediaId="coverMediaFileId ?? undefined"
                    />
                  </div>

                  <div class="form-section">
                    <q-input v-model="name" :label="$t('campaignSettings.general.nameLabel')" outlined dense dark color="primary" class="dialog-input">
                      <template #prepend><q-icon name="mdi-flag-outline" color="primary" size="18px" /></template>
                    </q-input>
                    <div class="field-hint q-mt-xs">{{ $t('campaignSettings.general.nameHint') }}</div>
                  </div>

                  <div class="form-section">
                    <q-input v-model="description" :label="$t('campaignSettings.general.descriptionLabel')" type="textarea" autogrow outlined dark color="primary" class="dialog-input">
                      <template #prepend><q-icon name="mdi-text-box-outline" color="primary" size="18px" /></template>
                    </q-input>
                    <div class="field-hint q-mt-xs">{{ $t('campaignSettings.general.descriptionHint') }}</div>
                  </div>

                  <div class="form-section">
                    <q-select
                      v-model="tags"
                      :label="$t('campaignSettings.general.tagsLabel')"
                      outlined dense dark color="primary"
                      multiple use-chips use-input hide-dropdown-icon
                      input-debounce="0"
                      new-value-mode="add-unique"
                      :options="[]"
                      class="dialog-input"
                    />
                    <div class="field-hint q-mt-xs">{{ $t('campaignSettings.general.tagsHint') }}</div>
                  </div>

                  <div class="toggle-row">
                    <div>
                      <div class="field-label">{{ $t('campaignSettings.general.publicLabel') }}</div>
                      <div class="field-hint">{{ $t('campaignSettings.general.publicHint') }}</div>
                    </div>
                    <q-toggle v-model="isPublic" color="primary" />
                  </div>

                  <div class="row justify-end q-mt-sm">
                    <q-btn no-caps class="btn-submit" icon="mdi-content-save-outline" :label="$t('campaignSettings.saveBtn')" :loading="saving" @click="saveGeneral" />
                  </div>
                </div>
              </div>
            </div>
          </q-tab-panel>

          <!-- JOUEURS -->
          <q-tab-panel name="players">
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
                    />
                    <q-btn flat round dense icon="mdi-content-copy" color="purple-3" size="sm" @click="copyInviteLink" :title="$t('campaignSettings.players.copyTooltip')">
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
                      <q-input v-model="searchUserId" :label="$t('campaignSettings.players.userIdLabel')" outlined dense dark color="primary" class="dialog-input" />
                    </div>
                    <div style="min-width: 150px">
                      <q-select v-model="newPlayerRole" :options="roleOptions" outlined dense dark color="primary" emit-value map-options :label="$t('campaignSettings.players.roleLabel')" class="dialog-input" />
                    </div>
                    <q-btn icon="mdi-account-plus" no-caps class="btn-add-player" :loading="addingPlayer" type="submit" />
                  </q-form>
                </div>
              </div>

              <div class="section-block">
                <div class="section-block-header">
                  <div class="section-block-title">{{ $t('campaignSettings.players.listSection') }}</div>
                  <div class="section-block-hint">{{ $t('campaignSettings.players.listHint') }}</div>
                </div>
                <q-list class="player-list">
                  <q-item v-for="(p, index) in players" :key="index" class="player-item">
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
                        <q-input
                          :model-value="p.pronouns ?? ''"
                          :placeholder="$t('campaignSettings.players.pronounsPlaceholder')"
                          outlined dense dark color="primary"
                          class="dialog-input pronouns-input"
                          @update:model-value="(v) => savePlayerProfile(p.id!, p.color ?? null, v as string)"
                        />
                        <div class="color-picker-wrapper">
                          <input
                            type="color"
                            :value="p.color ?? '#818cf8'"
                            class="native-color-picker"
                            :title="$t('campaignSettings.players.colorTitle')"
                            @change="(e) => savePlayerProfile(p.id!, (e.target as HTMLInputElement).value, p.pronouns ?? null)"
                          />
                          <q-icon name="mdi-palette" size="16px" class="color-picker-icon" :style="p.color ? { color: p.color } : {}" />
                        </div>
                        <q-select
                          :model-value="p.campaignRole"
                          :options="roleOptions"
                          outlined dense dark color="primary"
                          emit-value map-options
                          class="dialog-input role-select"
                          @update:model-value="(r) => updateRole(p.id!, r)"
                        />
                        <q-btn flat round dense icon="mdi-delete-outline" class="btn-icon-danger" @click="removePlayer(p.id!)" />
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
                      <q-toggle v-model="engine.permissions.playersCanMoveTokens" color="primary" :label="$t('campaignSettings.players.permMoveTokens')" />
                      <div class="field-hint">{{ $t('campaignSettings.players.permMoveTokensHint') }}</div>
                    </div>
                    <div class="toggle-item">
                      <q-toggle v-model="engine.permissions.playersCanRollDice" color="primary" :label="$t('campaignSettings.players.permRollDice')" />
                      <div class="field-hint">{{ $t('campaignSettings.players.permRollDiceHint') }}</div>
                    </div>
                    <div class="toggle-item">
                      <q-toggle v-model="engine.permissions.playersCanEditCharacters" color="primary" :label="$t('campaignSettings.players.permEditChars')" />
                      <div class="field-hint">{{ $t('campaignSettings.players.permEditCharsHint') }}</div>
                    </div>
                    <div class="toggle-item">
                      <q-toggle v-model="engine.gameplay.tokenSnapEnabled" color="primary" :label="$t('campaignSettings.players.permGridSnap')" />
                      <div class="field-hint">{{ $t('campaignSettings.players.permGridSnapHint') }}</div>
                    </div>
                  </div>
                  <div class="row justify-end q-mt-sm">
                    <q-btn no-caps class="btn-submit" icon="mdi-content-save-outline" :label="$t('campaignSettings.saveBtn')" :loading="savingSettings" @click="saveSettings" />
                  </div>
                </div>
              </div>
            </div>
          </q-tab-panel>

          <!-- SYSTÈME -->
          <q-tab-panel name="system">
            <div class="panel-content">
              <div class="section-block">
                <div class="section-block-header">
                  <div class="section-block-title">{{ $t('campaignSettings.system.sectionTitle') }}</div>
                  <div class="section-block-hint">{{ $t('campaignSettings.system.sectionHint') }}</div>
                </div>
                <div class="section-block-body">
                  <div class="system-display">
                    <img
                      v-if="currentSystem?.iconUrl"
                      :src="currentSystem.iconUrl"
                      class="system-icon-img"
                      alt=""
                    />
                    <q-icon v-else name="mdi-dice-d20" size="28px" class="system-icon" />
                    <div class="system-info">
                      <div class="system-label">{{ currentSystemLabel }}</div>
                      <div class="field-hint">{{ t('campaignSettings.system.keyLabel', { key: campaignStore.currentCampaign?.gameSystemKey ?? '—' }) }}</div>
                    </div>
                    <q-btn
                      v-if="currentSystem"
                      flat round dense
                      icon="mdi-information-outline"
                      color="purple-3"
                      size="sm"
                      @click="systemInfoOpen = true"
                    />
                  </div>

                  <!-- Description courte -->
                  <div v-if="currentSystem?.description" class="system-description">
                    {{ currentSystem.description }}
                  </div>

                  <!-- Popup règles complètes -->
                  <q-dialog v-model="systemInfoOpen">
                    <div class="system-info-dialog">
                      <div class="system-info-header">
                        <img
                          v-if="currentSystem?.iconUrl"
                          :src="currentSystem.iconUrl"
                          class="system-info-icon"
                          alt=""
                        />
                        <q-icon v-else name="mdi-dice-d20" size="28px" color="primary" />
                        <span class="system-info-title">{{ currentSystem?.label }}</span>
                        <q-btn flat round dense icon="mdi-close" color="purple-3" size="sm" @click="systemInfoOpen = false" />
                      </div>
                      <div v-if="currentSystem?.description" class="system-info-description">
                        {{ currentSystem.description }}
                      </div>
                      <div v-if="currentSystem?.rulesContent" class="system-info-rules">
                        <div class="system-info-rules-title">{{ $t('campaign.form.systemInfoRules') }}</div>
                        <div class="system-info-rules-content" v-html="markdownToHtml(currentSystem.rulesContent)" />
                      </div>
                      <div v-if="!currentSystem?.description && !currentSystem?.rulesContent" class="system-info-empty">
                        {{ $t('campaign.form.systemInfoEmpty') }}
                      </div>
                    </div>
                  </q-dialog>
                </div>
              </div>
            </div>
          </q-tab-panel>

          <!-- COMBAT -->
          <q-tab-panel name="combat">
            <div class="panel-content">
              <div class="section-block">
                <div class="section-block-header">
                  <div class="section-block-title">{{ $t('campaignSettings.combat.sectionTitle') }}</div>
                  <div class="section-block-hint">{{ $t('campaignSettings.combat.sectionHint') }}</div>
                </div>
                <div class="section-block-body">
                  <div class="form-section">
                    <q-select
                      v-model="engine.combat.initiativeMode"
                      :options="[
                        { label: 'Auto', value: 'auto' },
                        { label: $t('campaignSettings.combat.initiativeManual'), value: 'manual' },
                      ]"
                      outlined dense dark color="primary"
                      emit-value map-options
                      :label="$t('campaignSettings.combat.initiativeLabel')"
                      class="dialog-input"
                    />
                    <div class="field-hint q-mt-xs">{{ $t('campaignSettings.combat.initiativeHint') }}</div>
                  </div>

                  <div class="toggle-items q-mt-sm">
                    <div class="toggle-item">
                      <q-toggle v-model="engine.combat.statusEffectsEnabled" color="primary" :label="$t('campaignSettings.combat.statusEffects')" />
                      <div class="field-hint">{{ $t('campaignSettings.combat.statusEffectsHint') }}</div>
                    </div>
                    <div class="toggle-item">
                      <q-toggle v-model="engine.combat.showHpToPlayers" color="primary" :label="$t('campaignSettings.combat.showHp')" />
                      <div class="field-hint">{{ $t('campaignSettings.combat.showHpHint') }}</div>
                    </div>
                  </div>
                  <div class="row justify-end q-mt-sm">
                    <q-btn no-caps class="btn-submit" icon="mdi-content-save-outline" :label="$t('campaignSettings.saveBtn')" :loading="savingSettings" @click="saveSettings" />
                  </div>
                </div>
              </div>
            </div>
          </q-tab-panel>

        </q-tab-panels>
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDialogPluginComponent, useQuasar } from 'quasar';
import { CampaignStore } from 'src/stores/campaign';
import { GameSystemStore } from 'src/stores/gameSystem';
import { markdownToHtml } from 'src/utils/markdownToHtml';
import { MediaStore } from 'src/stores/media';
import type { CampaignPlayerDto } from 'src/interfaces/api/world/campaignPlayerDto';
import MediaUploader from 'src/components/media/MediaUploader.vue';
import dialog from 'src/plugin/dialog';

type MediaUploaderInstance = InstanceType<typeof MediaUploader>;

const props = defineProps<{
  campaignId: string | null;
}>();

defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef } = useDialogPluginComponent();
const mediaUploaderRef = ref<MediaUploaderInstance | null>(null);

const { t } = useI18n();
const $q = useQuasar();
const campaignStore = CampaignStore();

const mediaStore = MediaStore();

const tab = ref<'general' | 'players' | 'system' | 'combat'>('general');
const name = ref('');
const description = ref('');
const tags = ref<string[]>([]);
const isPublic = ref(false);
const coverMediaFileId = ref<string | null>(null);
const folders = ref([]);
const creatingFolder = ref({
  entityId: '',
  entityType: 'Campaign',
  name: null as string | null,
  parentId: null as string | null,
});
const saving = ref(false);
const searchUserId = ref('');
const newPlayerRole = ref('Player');
const addingPlayer = ref(false);
const gameSystemStore = GameSystemStore();

const currentSystemLabel = computed(() => {
  const key = campaignStore.currentCampaign?.gameSystemKey ?? '';
  return gameSystemStore.getLabel(key);
});

const currentSystem = computed(() =>
  gameSystemStore.getByKey(campaignStore.currentCampaign?.gameSystemKey ?? '')
);

const systemInfoOpen = ref(false);

const engine = ref({
  ruleset: {
    system: 'dnd5e',
    edition: '',
    customName: '',
  },

  gameplay: {
    mode: 'roleplay',
    turnBased: true,
    realTime: false,
    gridBased: true,
    tokenSnapEnabled: true,
  },

  dice: {
    visibility: 'public',
    advantageRule: true,
  },

  combat: {
    initiativeMode: 'auto',
    showHpToPlayers: true,
    statusEffectsEnabled: true,
  },

  permissions: {
    playersCanMoveTokens: true,
    playersCanRollDice: true,
    playersCanEditCharacters: false,
  },

  sync: {
    autosaveIntervalMs: 2000,
  },

  ui: {
    cinematicMode: false,
    showGridByDefault: true,
    floatingText: true,
  },
});

const players = computed<CampaignPlayerDto[]>(() => campaignStore.currentPlayers ?? []);

const roleOptions = computed(() => [
  { label: t('campaignSettings.players.rolePlayer'), value: 'Player' },
  { label: t('campaignSettings.players.roleGM'), value: 'GameMaster' },
  { label: t('campaignSettings.players.roleObserver'), value: 'Observer' },
]);

const savingSettings = ref(false);

onMounted(async () => {
  if (!gameSystemStore.loaded) await gameSystemStore.fetchAll();
  const c = campaignStore.currentCampaign;
  name.value = c?.name ?? '';
  description.value = c?.description ?? '';
  tags.value = c?.tags
    ? c.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    : [];
  isPublic.value = c?.isPublic ?? false;
  coverMediaFileId.value = c?.cover?.id ?? null;

  if (c?.settingsJson) {
    try {
      const saved = JSON.parse(c.settingsJson);
      if (saved.permissions) Object.assign(engine.value.permissions, saved.permissions);
      if (saved.combat) Object.assign(engine.value.combat, saved.combat);
      if (saved.gameplay) Object.assign(engine.value.gameplay, saved.gameplay);
    } catch { /* settingsJson malformé — on garde les defaults */ }
  }

  if (props.campaignId) {
    creatingFolder.value.entityId = props.campaignId;
    folders.value = await mediaStore.fetchAllFolder('Campaign', props.campaignId);
    await campaignStore.fetchAllPlayerInCampaign();
    const existingToken = await campaignStore.fetchInviteLink(props.campaignId);
    if (existingToken) {
      const base = window.location.origin;
      inviteLink.value = `${base}/#/campaign/join/${existingToken}`;
    }
  }
});

async function saveSettings() {
  if (!props.campaignId) return;
  savingSettings.value = true;
  try {
    await campaignStore.updateSettings(props.campaignId, {
      permissions: engine.value.permissions,
      combat: engine.value.combat,
      gameplay: engine.value.gameplay,
    });
  } finally {
    savingSettings.value = false;
  }
}

async function saveGeneral() {
  if (!campaignStore.currentCampaign) return;
  saving.value = true;
  try {
    const campaignId = props.campaignId;
    if (mediaUploaderRef.value) await mediaUploaderRef.value.upload(campaignId ?? '');
    await campaignStore.updateCampign({
      id: campaignStore.currentCampaign.id,
      worldId: campaignStore.currentCampaign.worldId,
      name: name.value,
      description: description.value,
      tags: tags.value.join(','),
      isPublic: isPublic.value,
      coverMediaFileId: coverMediaFileId.value ?? undefined,
    });
  } finally {
    saving.value = false;
  }
}

function addPlayer() {
  dialog.showDialog(
    t('campaignSettings.players.addConfirmTitle'),
    t('campaignSettings.players.addConfirmMsg'),
    t('campaignSettings.players.addConfirmBtn'),
    async () => {
      if (!props.campaignId || !searchUserId.value.trim()) return;
      addingPlayer.value = true;
      try {
        await campaignStore.addPlayer(
          props.campaignId,
          searchUserId.value.trim(),
          newPlayerRole.value,
        );
        searchUserId.value = '';
      } finally {
        addingPlayer.value = false;
      }
    },
  );
}

function removePlayer(playerId: string) {
  dialog.showDialog(
    t('campaignSettings.players.removeConfirmTitle'),
    t('campaignSettings.players.removeConfirmMsg'),
    t('campaignSettings.players.removeConfirmBtn'),
    async () => {
      if (!props.campaignId) return;
      await campaignStore.removePlayer(props.campaignId, playerId);
    },
  );
}

async function updateRole(playerId: string, role: string) {
  if (!props.campaignId) return;
  await campaignStore.updatePlayerRole(props.campaignId, playerId, role);
}

async function savePlayerProfile(playerId: string, color: string | null, pronouns: string | null) {
  if (!props.campaignId) return;
  await campaignStore.updatePlayerProfile(props.campaignId, playerId, color || null, pronouns || null);
}

const inviteLink = ref<string | null>(null);
const generatingInvite = ref(false);

async function generateInviteLink() {
  if (!props.campaignId) return;
  generatingInvite.value = true;
  try {
    const token = await campaignStore.createInviteLink(props.campaignId);
    if (token) {
      const base = window.location.origin;
      inviteLink.value = `${base}/#/campaign/join/${token}`;
    }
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
</script>

<style scoped lang="scss">
.campaign-settings-dialog {
  width: 640px;
  max-width: 96vw;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  background: rgba(20, 17, 56, 0.82);
  backdrop-filter: blur(24px) saturate(1.5);
  -webkit-backdrop-filter: blur(24px) saturate(1.5);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 20px;
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.42),
    0 0 0 1px rgba(255, 255, 255, 0.06),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
  overflow: hidden;
  color: #EEF2FF;
}

.header-bar {
  height: 3px;
  background: linear-gradient(90deg, #6366F1 0%, #A78BFA 55%, #F59E0B 100%);
  flex-shrink: 0;
}

.dialog-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px 20px;
  background: rgba(99, 102, 241, 0.08);
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
  flex-shrink: 0;
}

.header-icon {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: rgba(99, 102, 241, 0.15);
  border: 1px solid rgba(167, 139, 250, 0.20);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #A78BFA;
  flex-shrink: 0;
}

.header-info { flex: 1; }

.header-title {
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
  line-height: 1.2;
}

.header-subtitle {
  font-size: 12px;
  color: rgba(165, 180, 252, 0.50);
  font-family: 'Inter', sans-serif;
  margin-top: 2px;
}

.dialog-tabs {
  padding: 0 16px;
  background: rgba(99, 102, 241, 0.04);
  border-bottom: 1px solid rgba(167, 139, 250, 0.10);
  flex-shrink: 0;

  :deep(.q-tabs__indicator) { background: #6366F1; height: 2px; }
  :deep(.q-tab) {
    color: rgba(165, 180, 252, 0.50);
    font-family: 'Inter', sans-serif;
    font-size: 13px;
    min-height: 38px;
    padding: 0 12px;
  }
  :deep(.q-tab--active) { color: #A78BFA; }
  :deep(.q-tab:not(.q-tab--active):hover) { color: rgba(165, 180, 252, 0.80); }
  :deep(.q-tab__icon) { font-size: 16px; }
}

.panels-wrapper {
  flex: 1;
  min-height: 0;
  overflow-y: auto;

  :deep(.q-tab-panels) { background: transparent; }
  :deep(.q-tab-panel) { padding: 0; background: transparent; }
}

.panel-content {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

/* Section blocks */
.section-block {
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(167, 139, 250, 0.12);
  border-radius: 12px;
  overflow: hidden;
}

.section-block-header {
  padding: 12px 16px 10px;
  border-bottom: 1px solid rgba(167, 139, 250, 0.08);
}

.section-block-title {
  font-size: 13px;
  font-weight: 600;
  color: #EEF2FF;
  font-family: 'Inter', sans-serif;
}

.section-block-hint {
  font-size: 12px;
  color: rgba(165, 180, 252, 0.45);
  font-family: 'Inter', sans-serif;
  margin-top: 2px;
  line-height: 1.4;
}

.section-block-body {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

/* Form elements */
.form-section {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.field-label {
  font-size: 13px;
  font-weight: 500;
  color: #EEF2FF;
  font-family: 'Inter', sans-serif;
}

.field-hint {
  font-size: 12px;
  color: rgba(165, 180, 252, 0.45);
  font-family: 'Inter', sans-serif;
  line-height: 1.4;
}

.dialog-input {
  :deep(.q-field__control) { background: rgba(255, 255, 255, 0.05); border-radius: 8px; }
  :deep(.q-field--outlined .q-field__control:before) { border-color: rgba(167, 139, 250, 0.20); border-radius: 8px; }
  :deep(.q-field--outlined.q-field--focused .q-field__control:after) {
    border-color: rgba(99, 102, 241, 0.55);
    border-radius: 8px;
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.12);
  }
  :deep(.q-field__label) { color: rgba(165, 180, 252, 0.55); font-family: 'Inter', sans-serif; }
  :deep(.q-field__native), :deep(.q-field__input) { color: #EEF2FF; font-family: 'Inter', sans-serif; font-size: 14px; }
  :deep(.q-field__native::placeholder) { color: rgba(165, 180, 252, 0.28); }
  :deep(.q-chip) {
    background: rgba(99, 102, 241, 0.20);
    color: #A78BFA;
    border: 1px solid rgba(167, 139, 250, 0.25);
    border-radius: 6px;
  }
  :deep(.q-chip__icon) { color: #A78BFA; }
}

/* Toggle row (standalone) */
.toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 14px;
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(167, 139, 250, 0.12);
  border-radius: 10px;
}

/* Toggle list (multiple) */
.toggle-items {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.toggle-item {
  :deep(.q-toggle__label) { color: #EEF2FF; font-family: 'Inter', sans-serif; font-size: 13px; }
}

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

/* System display */
.system-display {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 10px 4px;
}

.system-icon {
  color: #A78BFA;
  opacity: 0.80;
  flex-shrink: 0;
}

.system-icon-img {
  width: 32px;
  height: 32px;
  object-fit: contain;
  border-radius: 6px;
  flex-shrink: 0;
}

.system-info {
  flex: 1;
}

.system-label {
  font-family: 'Inter', sans-serif;
  font-size: 14px;
  font-weight: 600;
  color: #EEF2FF;
}

.system-description {
  padding: 0 4px 10px;
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  color: rgba(238, 242, 255, 0.55);
  line-height: 1.5;
}

/* System info dialog */
.system-info-dialog {
  width: 480px;
  max-width: 96vw;
  max-height: 70vh;
  display: flex;
  flex-direction: column;
  background: rgba(20, 17, 56, 0.95);
  backdrop-filter: blur(24px);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 16px;
  overflow: hidden;
}

.system-info-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 20px;
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
  flex-shrink: 0;
}

.system-info-icon {
  width: 32px;
  height: 32px;
  object-fit: contain;
  border-radius: 6px;
  flex-shrink: 0;
}

.system-info-title {
  flex: 1;
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
}

.system-info-description {
  padding: 16px 20px 8px;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: rgba(238, 242, 255, 0.80);
  line-height: 1.6;
  flex-shrink: 0;
}

.system-info-rules {
  display: flex;
  flex-direction: column;
  flex: 1;
  overflow: hidden;
  padding: 0 20px 20px;
}

.system-info-rules-title {
  font-family: 'Inter', sans-serif;
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgba(165, 180, 252, 0.45);
  margin-bottom: 8px;
}

.system-info-rules-content {
  flex: 1;
  overflow-y: auto;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  line-height: 1.7;
  color: rgba(238, 242, 255, 0.80);
  background: rgba(255, 255, 255, 0.03);
  border: 1px solid rgba(167, 139, 250, 0.10);
  border-radius: 8px;
  padding: 14px 16px;
  margin: 0;

  &::-webkit-scrollbar { width: 4px; }
  &::-webkit-scrollbar-track { background: transparent; }
  &::-webkit-scrollbar-thumb { background: rgba(167, 139, 250, 0.25); border-radius: 2px; }

  :deep(p) { margin: 0 0 0.7em; }
  :deep(p:last-child) { margin-bottom: 0; }
  :deep(h1) { font-family: 'Gloock', serif; font-size: 1.15rem; color: #EEF2FF; margin: 0.8em 0 0.4em; }
  :deep(h2) { font-family: 'Gloock', serif; font-size: 1rem; color: #C4B5FD; margin: 0.7em 0 0.3em; }
  :deep(h3) { font-family: 'Inter', sans-serif; font-size: 0.85rem; font-weight: 600; color: #A78BFA; margin: 0.6em 0 0.25em; }
  :deep(strong) { color: #EEF2FF; font-weight: 700; }
  :deep(em) { color: #FBBF24; font-style: italic; }
  :deep(ul), :deep(ol) { padding-left: 1.4rem; margin: 0.4em 0; }
  :deep(li) { margin: 0.2em 0; }
  :deep(blockquote) { border-left: 3px solid rgba(99, 102, 241, 0.50); padding-left: 10px; color: rgba(165, 180, 252, 0.70); margin: 0.5em 0; }
  :deep(hr) { border: none; border-top: 1px solid rgba(167, 139, 250, 0.20); margin: 0.8em 0; }
}

.system-info-empty {
  padding: 20px;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: rgba(165, 180, 252, 0.45);
  text-align: center;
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

.btn-submit {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 6px 20px !important;
  border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.40) !important;
  &:hover:not([disabled]) { box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important; transform: translateY(-1px); }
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
