<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <div class="seuil-dialog seuil-dialog--narrow char-create" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead
        :title="t('character.form.title')"
        :subtitle="t('character.form.subtitle')"
        :title-id="titleId"
        icon="mdi-account-plus-outline"
        @close="onDialogCancel"
      />

      <q-form ref="formRef" class="seuil-dialog-form" @submit="submitForm">
        <div class="seuil-dialog-body">
          <q-input
            v-model="form.name"
            :label="t('character.form.nameInput')"
            outlined dense dark color="primary"
            autofocus
            maxlength="100"
            :rules="[(val) => !!val?.trim() || t('character.form.nameRequired')]"
            hide-bottom-space
          >
            <template #prepend><q-icon name="mdi-account-outline" size="18px" /></template>
          </q-input>

          <CharacterTypeSelect
            v-model="form.typeId"
            :label="t('character.form.typeInput')"
            :required-message="t('character.form.typeRequired')"
          />

          <q-select
            v-model="form.ownerId"
            :options="ownerOptions"
            :label="t('character.form.ownerInput')"
            outlined dense dark color="primary"
            emit-value map-options
            options-dark popup-content-class="sg-pop"
          >
            <template #prepend><q-icon name="mdi-account-key-outline" size="18px" /></template>
          </q-select>

          <q-select
            v-model="form.folderId"
            :options="folderOptions"
            :label="t('character.form.folderInput')"
            outlined dense dark color="primary"
            emit-value map-options clearable
            options-dark popup-content-class="sg-pop"
          >
            <template #prepend><q-icon name="mdi-folder-outline" size="18px" /></template>
            <template #no-option>
              <q-item><q-item-section class="text-caption">{{ t('character.configDialog.general.folderEmpty') }}</q-item-section></q-item>
            </template>
          </q-select>

          <p class="seuil-dialog-hint">{{ t('character.form.configureHint') }}</p>

          <div v-if="error" class="dialog-error" role="alert">
            <q-icon name="mdi-alert-circle-outline" size="16px" />
            <span>{{ error }}</span>
          </div>
        </div>

        <div class="seuil-dialog-foot">
          <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('common.cancel')" :disable="loading" @click="onDialogCancel" />
          <q-btn
            outline no-caps color="primary"
            :label="t('character.form.submitBtn')"
            :disable="loading"
            :loading="loading && !configure"
            @click="configure = false; formRef?.submit()"
          />
          <q-btn
            type="submit"
            unelevated no-caps
            icon="mdi-cog-outline"
            :label="t('character.form.submitConfigureBtn')"
            :disable="loading"
            :loading="loading && configure"
            class="seuil-dialog-ok"
            @click="configure = true"
          />
        </div>
      </q-form>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { QForm, useDialogPluginComponent } from 'quasar';
import { CharacterTypeStore } from 'src/stores/characterType';
import { CharacterStore } from 'src/stores/character';
import { CampaignStore } from 'src/stores/campaign';
import type { CharacterDto } from 'src/interfaces/api/world/characterDto';
import type { OwnerDto } from 'src/interfaces/api/user/ownerDto';
import type { CharacterFolderDto } from 'src/interfaces/api/world/characterFolderDto';
import { apiErrorMessage } from 'src/plugin/apiError';
import { useEscapeToCancel } from 'src/composables/ui/useEscapeToCancel';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';
import { NO_OWNER, flattenTree, ownerOptionsOf } from './config/characterConfigForm';
import CharacterTypeSelect from './CharacterTypeSelect.vue';

/** What the dialog hands back: the new character, and whether to open its settings next. */
export interface CharacterCreated { character: CharacterDto; configure: boolean }

/** New character of the current campaign; `folderId` = the Actors folder it is created in. */
const props = defineProps<{ folderId?: string | null }>();
const { t } = useI18n();

defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const characterTypeStore = CharacterTypeStore();
const characterStore = CharacterStore();
const campaignStore = CampaignStore();

const titleId = `char-create-${Math.random().toString(36).slice(2, 8)}`;
const formRef = ref<QForm | null>(null);
const loading = ref(false);
const error = ref('');
// Which button sent the form: "Create" or "Create and configure" (Enter = the latter).
const configure = ref(true);

const ownerOptions = computed(() =>
  ownerOptionsOf((campaignStore.currentPlayers as OwnerDto[]) ?? [], t('character.noOwner')),
);
const folderOptions = computed(() => {
  const folders = characterStore.getFolders;
  const childrenOf = (parentId: string | null) =>
    folders.filter((f) => (f.parentFolderId ?? null) === parentId).sort((a, b) => a.name.localeCompare(b.name));
  return flattenTree<CharacterFolderDto>(childrenOf(null), (f) => childrenOf(f.id));
});

// A single type is picked for the GM; the player is optional (none = the GM's character).
const types = characterTypeStore.getCharacterTypes;
const form = ref({
  name: '',
  typeId: types.length === 1 ? types[0]!.id : null,
  ownerId: NO_OWNER as string,
  folderId: props.folderId ?? null,
});

// Escape closes, unless a list of the form is open (it closes that list first).
useEscapeToCancel(
  () => { if (!loading.value) onDialogCancel(); },
  () => !!document.querySelector('.q-menu'),
);

async function submitForm() {
  const campaignId = campaignStore.currentCampaignId;
  if (!campaignId) return;
  error.value = '';
  loading.value = true;
  try {
    const payload = {
      name: form.value.name.trim(),
      type: { id: form.value.typeId },
      owner: form.value.ownerId !== NO_OWNER ? { id: form.value.ownerId } : undefined,
      folderId: form.value.folderId,
      mediaFileId: null,
      campaign: { id: campaignId },
      inventory: '',
      tokens: [],
    } as unknown as CharacterDto;
    const character = await characterStore.createCharacter(payload, campaignId);
    onDialogOK({ character, configure: configure.value } satisfies CharacterCreated);
  } catch (e: unknown) {
    error.value = apiErrorMessage(e);
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
/* The window look is .seuil-dialog (seuil.css), the same in the game. */
.char-create { width: 480px; }
</style>
