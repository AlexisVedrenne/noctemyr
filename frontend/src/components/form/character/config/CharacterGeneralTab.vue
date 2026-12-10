<template>
  <div>
    <div class="field-group">
      <div class="field-label">{{ t('character.configDialog.general.portraitLabel') }}</div>
      <div class="field-desc">{{ t('character.configDialog.general.portraitDesc') }}</div>
      <div class="image-picker">
        <q-img
          v-if="form.mediaFileId"
          :src="mediaUrl(form.mediaFileId, true)"
          class="image-thumb"
        />
        <div v-else class="image-thumb image-thumb--empty">
          <q-icon name="mdi-account-outline" size="32px" color="grey-6" />
        </div>
        <q-btn
          no-caps unelevated
          color="primary"
          icon="mdi-image-multiple"
          :label="t('character.configDialog.general.chooseImage')"
          size="sm"
          class="q-mt-xs"
          @click="emit('pick-portrait')"
        />
      </div>
    </div>

    <div class="field-group">
      <div class="field-label">{{ t('character.configDialog.general.infoLabel') }}</div>
      <div class="field-desc">{{ t('character.configDialog.general.infoDesc') }}</div>
      <div class="fields-col">
        <q-input
          v-model="form.name"
          :label="t('character.configDialog.general.nameInput')"
          outlined dense dark color="primary"
          maxlength="100"
          class="dialog-input"
          :rules="[(val) => !!val?.trim() || t('character.configDialog.general.nameRequired')]"
        >
          <template #prepend>
            <q-icon name="mdi-account-outline" color="primary" size="18px" />
          </template>
        </q-input>
        <q-select
          v-model="form.typeId"
          :options="typeOptions"
          :label="t('character.configDialog.general.typeInput')"
          outlined dense dark color="primary"
          emit-value map-options
          class="dialog-input"
          :rules="[(val) => !!val || t('character.configDialog.general.typeRequired')]"
        >
          <template #prepend>
            <q-icon name="mdi-shape-outline" color="primary" size="18px" />
          </template>
        </q-select>
      </div>
    </div>

    <div class="field-group">
      <div class="field-label">{{ t('character.configDialog.general.folderLabel') }}</div>
      <div class="field-desc">{{ t('character.configDialog.general.folderDesc') }}</div>
      <q-select
        v-model="form.folderId"
        :options="characterFolderOptions"
        :label="t('character.configDialog.general.folderInput')"
        outlined dense dark color="primary"
        emit-value map-options
        clearable
        class="dialog-input q-mt-sm"
      >
        <template #prepend>
          <q-icon name="mdi-folder-outline" color="primary" size="18px" />
        </template>
        <template #no-option>
          <q-item>
            <q-item-section class="text-grey-5 text-caption">{{ t('character.configDialog.general.folderEmpty') }}</q-item-section>
          </q-item>
        </template>
      </q-select>
    </div>

    <div class="field-group">
      <div class="field-label">{{ t('character.configDialog.general.loreLabel') }}</div>
      <div class="field-desc">{{ t('character.configDialog.general.loreDesc') }}</div>
      <q-toggle v-model="form.isLore" dark color="primary" :label="t('character.configDialog.general.loreToggle')" class="q-mt-sm" />
    </div>

    <div class="field-group">
      <div class="field-label">{{ t('character.configDialog.general.hideNameLabel') }}</div>
      <div class="field-desc">{{ t('character.configDialog.general.hideNameDesc') }}</div>
      <q-toggle v-model="form.hideNameForPlayers" dark color="warning" :label="t('character.configDialog.general.hideNameToggle')" class="q-mt-sm" />
    </div>

    <div class="field-group">
      <div class="field-label">{{ t('character.configDialog.general.shareSheetLabel') }}</div>
      <div class="field-desc">{{ t('character.configDialog.general.shareSheetDesc') }}</div>
      <q-toggle v-model="form.tokensShareSheet" dark color="primary" :label="t('character.configDialog.general.shareSheetToggle')" class="q-mt-sm" />
    </div>

    <div class="field-group">
      <div class="field-label">{{ t('character.configDialog.general.shareInventoryLabel') }}</div>
      <div class="field-desc">{{ t('character.configDialog.general.shareInventoryDesc') }}</div>
      <q-toggle v-model="form.tokensShareInventory" dark color="primary" :label="t('character.configDialog.general.shareInventoryToggle')" class="q-mt-sm" />
    </div>

    <div class="field-group">
      <div class="field-label">{{ t('character.configDialog.general.ownerLabel') }}</div>
      <div class="field-desc">{{ t('character.configDialog.general.ownerDesc') }}</div>
      <q-select
        v-model="ownerValue"
        :options="ownerOptions"
        :label="t('character.configDialog.general.ownerInput')"
        outlined dense dark color="primary"
        emit-value map-options
        class="dialog-input q-mt-sm"
      >
        <template #prepend>
          <q-icon name="mdi-account-key-outline" color="primary" size="18px" />
        </template>
      </q-select>
    </div>
    <!-- Shared across campaigns: where else it is, and whether this campaign follows the others -->
    <div v-if="shared" class="field-group shared-group">
      <div class="field-label shared-label">
        <q-icon name="mdi-link-variant" size="16px" />
        {{ t('character.configDialog.shared.label') }}
      </div>
      <div class="shared-where">{{ t('character.configDialog.shared.with', { campaigns: shared.campaigns.join(', ') }) }}</div>
      <div class="field-desc shared-hint">
        {{ shared.synced ? t('character.configDialog.shared.hintOn') : t('character.configDialog.shared.hintOff') }}
      </div>
      <q-toggle
        v-if="shared.canToggle"
        :model-value="shared.synced"
        :disable="shared.busy"
        :label="t('character.configDialog.shared.syncToggle')"
        dark color="primary"
        class="q-mt-sm shared-toggle"
        @update:model-value="(v: boolean) => emit('toggle-sync', v)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { CharacterTypeStore } from 'src/stores/characterType';
import { CharacterStore } from 'src/stores/character';
import { CampaignStore } from 'src/stores/campaign';
import type { OwnerDto } from 'src/interfaces/api/user/ownerDto';
import type { CharacterFolderDto } from 'src/interfaces/api/world/characterFolderDto';
import { mediaUrl } from 'src/utils/mediaUrl';
import { flattenTree, NO_OWNER, ownerOptionsOf, type CharacterConfigForm } from './characterConfigForm';

const form = defineModel<CharacterConfigForm>('form', { required: true });
/** Shared character: its other campaigns and this campaign's sync switch (null = this campaign only). */
defineProps<{
  shared?: { campaigns: string[]; synced: boolean; canToggle: boolean; busy: boolean } | null;
}>();
const emit = defineEmits<{ 'pick-portrait': []; 'toggle-sync': [value: boolean] }>();

const { t } = useI18n();
const characterTypeStore = CharacterTypeStore();
const characterStore = CharacterStore();
const campaignStore = CampaignStore();

const typeOptions = computed(() =>
  characterTypeStore.getCharacterTypes.map((type) => ({ label: type.name, value: type.id })),
);

const ownerOptions = computed(() =>
  ownerOptionsOf((campaignStore.currentPlayers as OwnerDto[]) ?? [], t('character.noOwner')),
);
// The form keeps null for "no player"; the select shows it as an option of its own.
const ownerValue = computed({
  get: () => form.value.ownerId ?? NO_OWNER,
  set: (v: string) => { form.value.ownerId = v === NO_OWNER ? null : v; },
});

// Character folders of the campaign, "Parent / Child", sorted by name.
const characterFolderOptions = computed(() => {
  const folders = characterStore.getFolders;
  const childrenOf = (parentId: string | null) =>
    folders.filter((f) => (f.parentFolderId ?? null) === parentId).sort((a, b) => a.name.localeCompare(b.name));
  return flattenTree<CharacterFolderDto>(childrenOf(null), (f) => childrenOf(f.id));
});
</script>

<style scoped lang="scss">
@use './char-form';

/* Shared character: its own block, apart from the settings above */
.shared-group {
  margin-top: 22px;
  padding-top: 16px;
  border-top: 1px solid rgba(167, 139, 250, 0.14);
  gap: 6px;
}
.shared-label {
  display: flex;
  align-items: center;
  gap: 6px;
}
.shared-where {
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: #E0E7FF;
}
.shared-hint { color: rgba(199, 210, 254, 0.62); }
</style>
