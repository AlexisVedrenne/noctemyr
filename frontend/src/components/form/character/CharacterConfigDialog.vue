<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <div class="char-config-dialog">
      <div class="header-bar" />

      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-account-cog" size="16px" />
        </div>
        <div class="header-title">{{ t('character.configDialog.title') }}</div>
        <q-btn
          flat round dense
          icon="mdi-book-open-page-variant-outline"
          color="primary"
          size="sm"
          :aria-label="t('character.configDialog.tooltipOpenSheet')"
          @click="sheetOpen = true"
        >
          <q-tooltip>{{ t('character.configDialog.tooltipOpenSheet') }}</q-tooltip>
        </q-btn>
        <q-btn flat round dense icon="mdi-close" color="grey-5" size="sm" :aria-label="t('common.close')" @click="onDialogCancel" />
      </div>

      <!-- Shared across campaigns: where else it is, and whether this campaign follows the others -->
      <div v-if="otherCampaigns.length" class="shared-banner">
        <q-icon name="mdi-link-variant" size="18px" class="shared-icon" />
        <div class="shared-text">
          <div class="shared-title">{{ t('character.configDialog.shared.with', { campaigns: otherCampaigns.join(', ') }) }}</div>
          <div class="shared-hint">{{ synced ? t('character.configDialog.shared.hintOn') : t('character.configDialog.shared.hintOff') }}</div>
        </div>
        <q-toggle
          v-if="isMJ && !isOrigin"
          :model-value="synced"
          :disable="syncing || loading"
          :label="t('character.configDialog.shared.syncToggle')"
          color="primary"
          dense
          class="shared-toggle"
          @update:model-value="onToggleSync"
        />
      </div>
      <div class="dialog-body">
        <q-tabs
          v-model="tab"
          inline-label
          dense
          align="left"
          active-color="primary"
          indicator-color="primary"
          class="char-tabs"
        >
          <q-tab no-caps name="general" icon="mdi-tune" :label="t('character.configDialog.tabs.general')" />
          <q-tab no-caps name="apparence" icon="mdi-image-outline" :label="t('character.configDialog.tabs.appearance')" />
          <q-tab no-caps name="vision" icon="mdi-eye-outline" :label="t('character.configDialog.tabs.vision')" />
          <q-tab no-caps name="lumiere" icon="mdi-lightbulb-outline" :label="t('character.configDialog.tabs.light')" />
        </q-tabs>
        <div class="tabs-separator" />

        <q-tab-panels v-model="tab" animated class="char-panels">
          <q-tab-panel name="general" class="panel-content">
            <CharacterGeneralTab v-model:form="form" @pick-portrait="openPicker('portrait')" />
          </q-tab-panel>
          <q-tab-panel name="apparence" class="panel-content">
            <CharacterAppearanceTab v-model:form="form" :media-folders="folders" @pick-token="openPicker('token')" @stamp-token="stampOpen = true" />
          </q-tab-panel>
          <q-tab-panel name="vision" class="panel-content">
            <CharacterVisionTab v-model:form="form" />
          </q-tab-panel>
          <q-tab-panel name="lumiere" class="panel-content">
            <CharacterLightTab v-model:form="form" />
          </q-tab-panel>
        </q-tab-panels>
      </div>

      <div v-if="error" class="dialog-error" role="alert">
        <q-icon name="mdi-alert-circle-outline" size="16px" />
        <span>{{ error }}</span>
      </div>

      <div class="dialog-footer">
        <button class="btn-cancel" :disabled="loading" @click="onDialogCancel">{{ t('common.cancel') }}</button>
        <q-btn
          unelevated no-caps
          icon="mdi-content-save-outline"
          :label="t('character.configDialog.saveBtn')"
          :loading="loading"
          class="btn-submit"
          @click="submit"
        />
      </div>
    </div>
  </q-dialog>

  <CharacterSheetDialog
    v-if="sheetOpen"
    v-model="sheetOpen"
    position="standard"
    :character="props.character"
    :is-m-j="isMJ"
    :current-user-id="currentUserId"
    :campaign-characters="characterStore.getCharacters"
    :game-system-key="campaignStore.currentCampaign?.gameSystemKey ?? null"
    :campaign-id="campaignStore.currentCampaignId ?? null"
  />

  <MediaPickerDialog
    v-model="pickerOpen"
    :folders="folders"
    :creat-folder="creatingFolder"
    @refresh="refresh"
    @select="selectFile"
  />

  <TokenStampDialog
    v-if="stampOpen"
    v-model="stampOpen"
    :character-id="form.id"
    :character-name="form.name"
    :portrait-id="form.mediaFileId"
    :token-id="form.tokenMediaFileId"
    :width-cells="Number(form.tokenWidthCells) || 1"
    :height-cells="Number(form.tokenHeightCells) || 1"
    :wardrobe-folder-id="form.wardrobeFolderId"
    :folders="folders"
    @refresh="refresh"
    @created="(id) => { form.tokenMediaFileId = id; }"
  />
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDialogPluginComponent } from 'quasar';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import { CharacterStore } from 'src/stores/character';
import { CampaignStore } from 'src/stores/campaign';
import { MediaStore } from 'src/stores/media';
import { InventoryStore } from 'src/stores/inventory';
import MediaPickerDialog from 'src/components/media/MediaPickerDialog.vue';
import TokenStampDialog from './config/TokenStampDialog.vue';
import type { CreatingFolder, MediaFolder } from 'src/components/media/mediaTypes';
import CharacterSheetDialog from 'src/components/game/CharacterSheetDialog.vue';
import session from 'src/plugin/localStorage';
import dialog from 'src/plugin/dialog';
import { apiErrorMessage } from 'src/plugin/apiError';
import { useEscapeToCancel } from 'src/composables/useEscapeToCancel';
import { formFromCharacter, payloadFromForm, type CharacterConfigTab } from './config/characterConfigForm';
import CharacterGeneralTab from './config/CharacterGeneralTab.vue';
import CharacterAppearanceTab from './config/CharacterAppearanceTab.vue';
import CharacterVisionTab from './config/CharacterVisionTab.vue';
import CharacterLightTab from './config/CharacterLightTab.vue';

const { t } = useI18n();

const props = defineProps<{ character: CharacterDto }>();
defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const characterStore = CharacterStore();
const campaignStore = CampaignStore();
const mediaStore = MediaStore();
const inventoryStore = InventoryStore();

const tab = ref<CharacterConfigTab>('general');
const form = ref(formFromCharacter(props.character));
const loading = ref(false);
const error = ref('');

const sheetOpen = ref(false);
// True while the "sync the sheets" confirmation is open (it keeps Escape for itself).
const confirming = ref(false);
const isMJ = computed(() => campaignStore.myRole === 'Owner' || campaignStore.myRole === 'GameMaster');
// ── Shared across the campaigns of the world ──
const otherCampaigns = computed(() =>
  (props.character.campaigns ?? []).filter((c) => c.id !== campaignStore.currentCampaignId).map((c) => c.name),
);
const isOrigin = computed(() =>
  (props.character.campaigns ?? []).some((c) => c.isOrigin && c.id === campaignStore.currentCampaignId),
);
const synced = ref(props.character.isSynced !== false);
const syncing = ref(false);
/**
 * Off: this campaign keeps its own copy (sheet, inventory, look, vision, light), nothing is lost.
 * Back on: that copy is dropped, so it asks first. The form then shows the version now used.
 */
function onToggleSync(value: boolean) {
  if (value) {
    confirming.value = true;
    dialog.showDialog(
      t('character.configDialog.shared.resyncTitle'),
      t('character.configDialog.shared.resyncMsg'),
      t('character.configDialog.shared.resyncOk'),
      () => { confirming.value = false; void applySync(true); },
      undefined,
      t('common.cancel'),
      () => { confirming.value = false; },
    );
    return;
  }
  void applySync(false);
}
async function applySync(value: boolean) {
  const campaignId = campaignStore.currentCampaignId;
  if (!campaignId) return;
  error.value = '';
  syncing.value = true;
  try {
    const dto = await characterStore.setSync(props.character.id, campaignId, value);
    synced.value = dto.isSynced !== false;
    form.value = formFromCharacter(dto);
    inventoryStore.forgetCharacter(props.character.id);
  } catch (e: unknown) {
    error.value = apiErrorMessage(e);
  } finally {
    syncing.value = false;
  }
}
const currentUserId = computed(() => session.getUser()?.id ?? null);

// ── Media folders of the character (portrait / token pickers, wardrobe folder) ──
const folders = ref<MediaFolder[]>([]);
const creatingFolder = ref<CreatingFolder>({ entityId: props.character.id, entityType: 'Character', name: null, parentId: null });
const pickerOpen = ref(false);
const pickerTarget = ref<'portrait' | 'token'>('portrait');
// Token image generator, opened from the appearance tab.
const stampOpen = ref(false);

onMounted(async () => {
  if (characterStore.getFolders.length === 0 && campaignStore.currentCampaignId) {
    await characterStore.fetchFolders(campaignStore.currentCampaignId);
  }
  await refresh();
});

async function refresh() {
  folders.value = await mediaStore.fetchAllFolder('Character', form.value.id);
}

function openPicker(target: 'portrait' | 'token') {
  pickerTarget.value = target;
  pickerOpen.value = true;
}

function selectFile(mediaFileId: string) {
  if (pickerTarget.value === 'token') form.value.tokenMediaFileId = mediaFileId;
  else form.value.mediaFileId = mediaFileId;
}

// Escape closes the dialog, unless something opened from it has the key (list, colour picker,
// sheet, media picker, confirmation).
useEscapeToCancel(
  () => {
    // The sheet opened from here closes first.
    if (sheetOpen.value) { sheetOpen.value = false; return; }
    if (!loading.value) onDialogCancel();
  },
  () => confirming.value || pickerOpen.value || stampOpen.value || !!document.querySelector('.q-menu'),
);

async function submit() {
  error.value = '';
  if (!form.value.name.trim()) {
    tab.value = 'general';
    error.value = t('character.configDialog.general.nameRequired');
    return;
  }
  // Non lié → lié : les fiches propres des tokens vont être écrasées par celle du perso ;
  // les inventaires propres des tokens rejoignent celui du perso.
  const relinkingSheet = form.value.tokensShareSheet && props.character.tokensShareSheet === false;
  const relinkingInventory = form.value.tokensShareInventory && props.character.tokensShareInventory === false;
  const steps = [
    ...(relinkingSheet ? [['shareSheetConfirmTitle', 'shareSheetConfirmMsg', 'shareSheetConfirmOk']] : []),
    ...(relinkingInventory ? [['shareInventoryConfirmTitle', 'shareInventoryConfirmMsg', 'shareInventoryConfirmOk']] : []),
  ];
  const ask = (i: number) => {
    const step = steps[i];
    if (!step) { confirming.value = false; void save(); return; }
    const [title, msg, ok] = step as [string, string, string];
    confirming.value = true;
    dialog.showDialog(
      t(`character.configDialog.general.${title}`),
      t(`character.configDialog.general.${msg}`),
      t(`character.configDialog.general.${ok}`),
      () => ask(i + 1),
      undefined,
      t('common.cancel'),
      () => { confirming.value = false; },
    );
  };
  if (steps.length) { ask(0); return; }
  await save();
}

/** Saves; a refusal or a failure is shown in the dialog, which stays open with what was typed. */
async function save() {
  error.value = '';
  loading.value = true;
  try {
    const campaignId = campaignStore.currentCampaignId as string;
    const payload = payloadFromForm(props.character, { ...form.value, name: form.value.name.trim() }, campaignId);
    await characterStore.updateCharacter(payload, campaignId);
    // Inventories of this character now live elsewhere (tokens / character): reload when shown.
    if (form.value.tokensShareInventory !== (props.character.tokensShareInventory ?? true)) {
      inventoryStore.forgetCharacter(props.character.id);
    }
    onDialogOK();
  } catch (e: unknown) {
    error.value = apiErrorMessage(e);
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped lang="scss">
.char-config-dialog {
  width: 600px;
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
  color: #eef2ff;
}
.header-bar {
  height: 3px;
  background: linear-gradient(90deg, #6366f1 0%, #a78bfa 55%, #f59e0b 100%);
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
  border: 1px solid rgba(167, 139, 250, 0.2);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #a78bfa;
}
.header-title {
  flex: 1;
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #eef2ff;
}
.dialog-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 20px;
  border-top: 1px solid rgba(167, 139, 250, 0.1);
  flex-shrink: 0;
}

// Tabs
.char-tabs {
  background: transparent;
  flex-shrink: 0;
  padding: 0 8px;

  :deep(.q-tab) {
    color: rgba(165, 180, 252, 0.5);
    font-size: 13px;
  }
  :deep(.q-tab--active) {
    color: #818cf8;
  }
  :deep(.q-tab__indicator) {
    height: 2px;
  }
}
.tabs-separator {
  height: 1px;
  background: rgba(167, 139, 250, 0.12);
  flex-shrink: 0;
}
.char-panels {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  background: transparent;

  :deep(.q-tab-panel) {
    background: transparent;
  }
}

// Panel layout
.panel-content {
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

// Footer buttons
.btn-cancel {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 13px;
  color: rgba(165, 180, 252, 0.55);
  padding: 8px 12px;
  border-radius: 6px;
  transition: color 150ms, background 150ms;
  font-family: 'Inter', sans-serif;

  &:hover {
    color: rgba(165, 180, 252, 0.9);
    background: rgba(255, 255, 255, 0.05);
  }
  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
}
.btn-submit {
  background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%) !important;
  color: #fff !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 6px 20px !important;
  border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.4) !important;

  &:hover:not([disabled]) {
    box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important;
    transform: translateY(-1px);
  }
}
.dialog-error {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 20px 12px;
  padding: 8px 12px;
  border-radius: 8px;
  border: 1px solid rgba(248, 113, 113, 0.45);
  background: rgba(127, 29, 29, 0.35);
  color: #FECACA;
  font-size: 13px;
  flex-shrink: 0;
}
/* Shared character banner */
.shared-banner {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 10px 16px 0;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid rgba(167, 139, 250, 0.25);
  background: rgba(99, 102, 241, 0.10);
}
.shared-icon { color: #A78BFA; flex-shrink: 0; }
.shared-text { flex: 1; min-width: 0; }
.shared-title { font-size: 13px; color: #EEF2FF; }
.shared-hint { font-size: 12px; color: rgba(199, 210, 254, 0.75); margin-top: 2px; }
.shared-toggle { flex-shrink: 0; font-size: 12px; color: #EEF2FF; }
</style>
