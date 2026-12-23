<template>
  <q-dialog ref="dialogRef" persistent maximized-mobile @hide="onDialogHide">
    <div class="seuil-dialog char-config" role="dialog" :aria-labelledby="titleId">
      <!-- Who: portrait (click = change it), name, player and type, as they are being edited -->
      <header class="seuil-dialog-head cc-head">
        <button type="button" class="cc-head-portrait" :style="{ '--c': ownerColor }" :aria-label="t('character.configDialog.changePortrait')" @click="openPicker('portrait')">
          <img v-if="form.mediaFileId" :src="mediaUrl(form.mediaFileId, true)" alt="" />
          <q-icon v-else name="mdi-account-outline" size="26px" />
        </button>
        <div class="head-text">
          <h2 :id="titleId" class="seuil-dialog-title">{{ form.name.trim() || t('character.configDialog.title') }}</h2>
          <p class="seuil-dialog-sub">{{ t('character.configDialog.title') }} · {{ subtitle }}</p>
        </div>
        <q-btn flat dense no-caps icon="mdi-book-open-page-variant-outline" :label="t('character.configDialog.openSheet')" class="cc-head-sheet" @click="sheetOpen = true">
          <q-tooltip class="sg-pop">{{ t('character.configDialog.tooltipOpenSheet') }}</q-tooltip>
        </q-btn>
        <q-btn flat round dense icon="mdi-close" class="head-close" :aria-label="t('common.close')" @click="onDialogCancel" />
      </header>

      <q-tabs v-model="tab" align="left" inline-label no-caps outside-arrows mobile-arrows class="cc-tabs">
        <q-tab name="general" icon="mdi-tune-variant" :label="t('character.configDialog.tabs.general')" />
        <q-tab name="apparence" icon="mdi-image-outline" :label="t('character.configDialog.tabs.appearance')" />
        <q-tab name="vision" icon="mdi-eye-outline" :label="t('character.configDialog.tabs.vision')">
          <span v-if="form.visionEnabled" class="cc-on" :aria-label="t('character.configDialog.tabOn')" />
        </q-tab>
        <q-tab name="lumiere" icon="mdi-lightbulb-outline" :label="t('character.configDialog.tabs.light')">
          <span v-if="form.lightEnabled" class="cc-on" :aria-label="t('character.configDialog.tabOn')" />
        </q-tab>
      </q-tabs>

      <div class="cc-panels">
        <q-tab-panels v-model="tab" animated>
          <q-tab-panel name="general">
            <CharacterGeneralTab
              v-model:form="form"
              :shared="sharedInfo"
              :current-type="props.character.type"
              @pick-portrait="openPicker('portrait')"
              @toggle-sync="onToggleSync"
            />
          </q-tab-panel>
          <q-tab-panel name="apparence">
            <CharacterAppearanceTab v-model:form="form" :media-folders="folders" @pick-token="openPicker('token')" @stamp-token="stampOpen = true" />
          </q-tab-panel>
          <q-tab-panel name="vision">
            <CharacterVisionTab v-model:form="form" />
          </q-tab-panel>
          <q-tab-panel name="lumiere">
            <CharacterLightTab v-model:form="form" />
          </q-tab-panel>
        </q-tab-panels>
      </div>

      <div class="seuil-dialog-foot">
        <div v-if="error" class="dialog-error cc-error" role="alert">
          <q-icon name="mdi-alert-circle-outline" size="16px" />
          <span>{{ error }}</span>
        </div>
        <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('common.cancel')" :disable="loading" @click="onDialogCancel" />
        <q-btn
          unelevated no-caps
          icon="mdi-content-save-outline"
          :label="t('character.configDialog.saveBtn')"
          :loading="loading"
          class="seuil-dialog-ok"
          @click="submit"
        />
      </div>
    </div>
  </q-dialog>

  <CharacterSheetDialog
    v-if="sheetOpen"
    v-model="sheetOpen"
    position="standard"
    modal
    :character="props.character"
    :is-m-j="isMJ"
    :current-user-id="currentUserId"
    :campaign-characters="characterStore.getCharacters"
    :game-system-key="campaignStore.currentCampaign?.gameSystemKey ?? null"
    :campaign-id="campaignStore.currentCampaignId ?? null"
  />

  <MediaPickerDialog
    v-model="pickerOpen"
    :current-id="pickerTarget === 'token' ? form.tokenMediaFileId : form.mediaFileId"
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
import CharacterSheetDialog from 'src/components/game/sheet/CharacterSheetDialog.vue';
import session from 'src/plugin/localStorage';
import { apiErrorMessage } from 'src/plugin/apiError';
import { mediaUrl } from 'src/utils/mediaUrl';
import { useEscapeToCancel } from 'src/composables/ui/useEscapeToCancel';
import { useSeuilConfirm } from 'src/composables/ui/useSeuilConfirm';
import { formFromCharacter, payloadFromForm, NO_OWNER, type CharacterConfigTab } from './config/characterConfigForm';
import CharacterGeneralTab from './config/CharacterGeneralTab.vue';
import CharacterAppearanceTab from './config/CharacterAppearanceTab.vue';
import CharacterVisionTab from './config/CharacterVisionTab.vue';
import CharacterLightTab from './config/CharacterLightTab.vue';

const { t } = useI18n();

const props = defineProps<{ character: CharacterDto; initialTab?: CharacterConfigTab }>();
defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const characterStore = CharacterStore();
const campaignStore = CampaignStore();
const mediaStore = MediaStore();
const inventoryStore = InventoryStore();
const { confirm, open: confirming } = useSeuilConfirm();

const titleId = `char-config-${Math.random().toString(36).slice(2, 8)}`;
const tab = ref<CharacterConfigTab>(props.initialTab ?? 'general');
const form = ref(formFromCharacter(props.character));
const loading = ref(false);
const error = ref('');

const sheetOpen = ref(false);
const isMJ = computed(() => campaignStore.myRole === 'Owner' || campaignStore.myRole === 'GameMaster');

// Head: the player chosen in the form (its colour rings the portrait) and the type.
interface Member { id: string; pseudo?: string | null; color?: string | null }
const owner = computed(() => {
  const id = form.value.ownerId;
  if (!id || id === NO_OWNER) return null;
  return ((campaignStore.currentPlayers ?? []) as Member[]).find((p) => p.id === id) ?? null;
});
const ownerColor = computed(() => owner.value?.color || 'var(--sd-gold-line)');
const subtitle = computed(() => owner.value?.pseudo || (form.value.ownerId ? props.character.owner?.pseudo : null) || t('character.noOwner'));

// ── Shared across the campaigns of the world ──
const otherCampaigns = computed(() =>
  (props.character.campaigns ?? []).filter((c) => c.id !== campaignStore.currentCampaignId).map((c) => c.name),
);
const isOrigin = computed(() =>
  (props.character.campaigns ?? []).some((c) => c.isOrigin && c.id === campaignStore.currentCampaignId),
);
const synced = ref(props.character.isSynced !== false);
const syncing = ref(false);
// Section of the General tab; none for a character of this campaign only.
const sharedInfo = computed(() => (otherCampaigns.value.length
  ? { campaigns: otherCampaigns.value, synced: synced.value, canToggle: isMJ.value && !isOrigin.value, busy: syncing.value || loading.value }
  : null));
/**
 * Off: this campaign keeps its own copy (sheet, inventory, look, vision, light), nothing is lost.
 * Back on: that copy is dropped, so it asks first. The form then shows the version now used.
 */
async function onToggleSync(value: boolean) {
  if (value) {
    const ok = await confirm({
      title: t('character.configDialog.shared.resyncTitle'),
      message: t('character.configDialog.shared.resyncMsg'),
      confirmLabel: t('character.configDialog.shared.resyncOk'),
      danger: true,
      icon: 'mdi-link-variant',
    });
    if (!ok) return;
  }
  await applySync(value);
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
  // Not shared -> shared: the tokens' own sheets are replaced by the character's;
  // the tokens' own inventories join the character's.
  if (form.value.tokensShareSheet && props.character.tokensShareSheet === false) {
    const ok = await confirm({
      title: t('character.configDialog.general.shareSheetConfirmTitle'),
      message: t('character.configDialog.general.shareSheetConfirmMsg'),
      confirmLabel: t('character.configDialog.general.shareSheetConfirmOk'),
      danger: true,
      icon: 'mdi-card-account-details-outline',
    });
    if (!ok) return;
  }
  if (form.value.tokensShareInventory && props.character.tokensShareInventory === false) {
    const ok = await confirm({
      title: t('character.configDialog.general.shareInventoryConfirmTitle'),
      message: t('character.configDialog.general.shareInventoryConfirmMsg'),
      confirmLabel: t('character.configDialog.general.shareInventoryConfirmOk'),
      icon: 'mdi-bag-personal-outline',
    });
    if (!ok) return;
  }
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
/* The window look is .seuil-dialog (seuil.css), the same in the game. */
.char-config { width: 640px; height: min(820px, 90vh); }
.cc-head { align-items: center; padding-left: 20px; }
.cc-head-portrait {
  flex-shrink: 0;
  width: 52px;
  height: 52px;
  padding: 0;
  border-radius: 50%;
  overflow: hidden;
  display: grid;
  place-items: center;
  background: var(--sd-night-0);
  border: 2px solid var(--c);
  box-shadow: 0 0 0 3px var(--sd-night-1);
  color: var(--sd-ink-muted);
  cursor: pointer;
  img { width: 100%; height: 100%; object-fit: cover; display: block; }
  &:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: 3px; }
}
.cc-head-sheet { color: var(--sd-gold) !important; }
.cc-tabs { padding: 0 8px; flex-shrink: 0; }
.cc-tabs :deep(.q-tab) { padding: 0 12px; }
.cc-tabs :deep(.q-tab__icon) { font-size: 18px; }
/* "On" dot on the Vision / Light tabs. */
.cc-on {
  width: 6px;
  height: 6px;
  margin-left: 6px;
  border-radius: 50%;
  background: var(--sd-gold);
}
.cc-panels { flex: 1; min-height: 0; overflow-y: auto; }
.cc-panels :deep(.q-tab-panel) { padding: 0; background: transparent; }
.cc-error { flex: 1 1 100%; }

@media (max-width: 600px) {
  .char-config { height: 100vh; }
  .cc-head-sheet :deep(.q-btn__content .block) { display: none; }
}
</style>
