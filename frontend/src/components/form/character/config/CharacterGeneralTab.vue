<template>
  <div class="cc-tab">
    <!-- Who it is -->
    <section class="cc-section" aria-labelledby="cc-identity">
      <div class="cc-section-head">
        <h3 id="cc-identity" class="cc-section-title"><q-icon name="mdi-account-outline" size="18px" />{{ t('character.configDialog.general.sectionIdentity') }}</h3>
      </div>
      <div class="cc-portrait-row">
        <button type="button" class="cc-portrait" :aria-label="t('character.configDialog.changePortrait')" @click="emit('pick-portrait')">
          <img v-if="form.mediaFileId" :src="mediaUrl(form.mediaFileId, true)" alt="" />
          <q-icon v-else name="mdi-account-outline" size="32px" />
        </button>
        <div class="cc-portrait-text">
          <span class="cc-label">{{ t('character.configDialog.general.portraitLabel') }}</span>
          <p class="cc-hint">{{ t('character.configDialog.general.portraitDesc') }}</p>
          <q-btn flat dense no-caps icon="mdi-image-multiple" :label="t('character.configDialog.general.chooseImage')" class="cc-link" @click="emit('pick-portrait')" />
        </div>
      </div>
      <div class="cc-fields">
        <q-input
          v-model="form.name"
          :label="t('character.configDialog.general.nameInput')"
          outlined dense dark color="primary"
          maxlength="100"
          :rules="[(val) => !!val?.trim() || t('character.configDialog.general.nameRequired')]"
          hide-bottom-space
        />
        <div class="cc-row">
          <CharacterTypeSelect
            v-model="form.typeId"
            :label="t('character.configDialog.general.typeInput')"
            :required-message="t('character.configDialog.general.typeRequired')"
            :current-type="currentType"
          />
          <q-select
            v-model="ownerValue"
            :options="ownerOptions"
            :label="t('character.configDialog.general.ownerInput')"
            outlined dense dark color="primary"
            emit-value map-options
            options-dark popup-content-class="sg-pop"
          >
            <template #prepend><q-icon name="mdi-account-key-outline" size="18px" /></template>
          </q-select>
        </div>
        <p class="cc-hint">{{ t('character.configDialog.general.ownerDesc') }}</p>
        <q-select
          v-model="form.folderId"
          :options="characterFolderOptions"
          :label="t('character.configDialog.general.folderInput')"
          outlined dense dark color="primary"
          emit-value map-options clearable
          options-dark popup-content-class="sg-pop"
        >
          <template #prepend><q-icon name="mdi-folder-outline" size="18px" /></template>
          <template #no-option>
            <q-item><q-item-section class="text-caption">{{ t('character.configDialog.general.folderEmpty') }}</q-item-section></q-item>
          </template>
        </q-select>
      </div>
    </section>

    <!-- Several tokens of this character on the maps -->
    <section class="cc-section" aria-labelledby="cc-tokens">
      <div class="cc-section-head">
        <h3 id="cc-tokens" class="cc-section-title"><q-icon name="mdi-account-multiple-outline" size="18px" />{{ t('character.configDialog.general.sectionTokens') }}</h3>
        <p class="cc-hint">{{ t('character.configDialog.general.sectionTokensHint') }}</p>
      </div>
      <div class="cc-switch">
        <div class="cc-switch-text">
          <span class="cc-switch-label">{{ t('character.configDialog.general.shareSheetToggle') }}</span>
          <span class="cc-hint">{{ t('character.configDialog.general.shareSheetDesc') }}</span>
        </div>
        <q-toggle v-model="form.tokensShareSheet" dark color="primary" :aria-label="t('character.configDialog.general.shareSheetToggle')" />
      </div>
      <div class="cc-switch">
        <div class="cc-switch-text">
          <span class="cc-switch-label">{{ t('character.configDialog.general.shareInventoryToggle') }}</span>
          <span class="cc-hint">{{ t('character.configDialog.general.shareInventoryDesc') }}</span>
        </div>
        <q-toggle v-model="form.tokensShareInventory" dark color="primary" :aria-label="t('character.configDialog.general.shareInventoryToggle')" />
      </div>
    </section>

    <!-- What the players see of it -->
    <section class="cc-section" aria-labelledby="cc-players">
      <div class="cc-section-head">
        <h3 id="cc-players" class="cc-section-title"><q-icon name="mdi-eye-outline" size="18px" />{{ t('character.configDialog.general.sectionPlayers') }}</h3>
      </div>
      <div class="cc-switch">
        <div class="cc-switch-text">
          <span class="cc-switch-label">{{ t('character.configDialog.general.hideNameToggle') }}</span>
          <span class="cc-hint">{{ t('character.configDialog.general.hideNameDesc') }}</span>
        </div>
        <q-toggle v-model="form.hideNameForPlayers" dark color="primary" :aria-label="t('character.configDialog.general.hideNameToggle')" />
      </div>
      <div class="cc-switch">
        <div class="cc-switch-text">
          <span class="cc-switch-label">{{ t('character.configDialog.general.bossToggle') }}</span>
          <span class="cc-hint">{{ t('character.configDialog.general.bossDesc') }}</span>
        </div>
        <q-toggle v-model="form.isBoss" dark color="primary" :aria-label="t('character.configDialog.general.bossToggle')" />
      </div>
      <div class="cc-switch">
        <div class="cc-switch-text">
          <span class="cc-switch-label">{{ t('character.configDialog.general.loreToggle') }}</span>
          <span class="cc-hint">{{ t('character.configDialog.general.loreDesc') }}</span>
        </div>
        <q-toggle v-model="form.isLore" dark color="primary" :aria-label="t('character.configDialog.general.loreToggle')" />
      </div>
    </section>

    <!-- Shared across campaigns: where else it is, and whether this campaign follows the others -->
    <section v-if="shared" class="cc-section cc-shared" aria-labelledby="cc-shared">
      <div class="cc-section-head">
        <h3 id="cc-shared" class="cc-section-title"><q-icon name="mdi-link-variant" size="18px" />{{ t('character.configDialog.shared.label') }}</h3>
        <p class="cc-where">{{ t('character.configDialog.shared.with', { campaigns: shared.campaigns.join(', ') }) }}</p>
        <p class="cc-hint">{{ shared.synced ? t('character.configDialog.shared.hintOn') : t('character.configDialog.shared.hintOff') }}</p>
      </div>
      <div v-if="shared.canToggle" class="cc-switch">
        <span class="cc-switch-label">{{ t('character.configDialog.shared.syncToggle') }}</span>
        <q-toggle
          :model-value="shared.synced"
          :disable="shared.busy"
          :aria-label="t('character.configDialog.shared.syncToggle')"
          dark color="primary"
          @update:model-value="(v: boolean) => emit('toggle-sync', v)"
        />
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import CharacterTypeSelect from '../CharacterTypeSelect.vue';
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
  /** The character's type now (kept in the list even if it is not one of the campaign's). */
  currentType?: { id: string; name: string | null } | null | undefined;
}>();
const emit = defineEmits<{ 'pick-portrait': []; 'toggle-sync': [value: boolean] }>();

const { t } = useI18n();
const characterStore = CharacterStore();
const campaignStore = CampaignStore();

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

.cc-portrait-row { display: flex; align-items: center; gap: 16px; }
.cc-portrait {
  flex-shrink: 0;
  width: 72px;
  height: 72px;
  padding: 0;
  border-radius: 50%;
  overflow: hidden;
  display: grid;
  place-items: center;
  background: var(--sd-night-0);
  border: 2px solid var(--sd-gold-line);
  color: var(--sd-ink-muted);
  cursor: pointer;
  transition: border-color var(--sg-quick, 150ms);
  img { width: 100%; height: 100%; object-fit: cover; display: block; }
  &:hover, &:focus-visible { border-color: var(--sd-gold); outline: none; }
}
.cc-portrait-text { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; min-width: 0; }
.cc-link { margin-left: -6px; color: var(--sd-gold) !important; }
.cc-shared { border-color: var(--sd-line); }
.cc-where { margin: 0; color: var(--sd-ink); }
</style>
