<template>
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
          <q-btn no-caps class="btn-submit" icon="mdi-content-save-outline" :label="$t('campaignSettings.saveBtn')" :loading="saving" @click="save" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { CampaignStore } from 'src/stores/campaign';
import MediaUploader from 'src/components/media/MediaUploader.vue';

/** Cover, name, description, tags, visibility of the current campaign. */
const props = defineProps<{ campaignId: string | null }>();
/** Name being edited (shown in the dialog header). */
const name = defineModel<string>('name', { required: true });

const { t: $t } = useI18n();
const campaignStore = CampaignStore();
const mediaUploaderRef = ref<InstanceType<typeof MediaUploader> | null>(null);

const c = campaignStore.currentCampaign;
const description = ref(c?.description ?? '');
const tags = ref<string[]>(c?.tags ? c.tags.split(',').map((tag) => tag.trim()).filter(Boolean) : []);
const isPublic = ref(c?.isPublic ?? false);
const coverMediaFileId = ref<string | null>(c?.cover?.id ?? null);
const saving = ref(false);

async function save() {
  const campaign = campaignStore.currentCampaign;
  if (!campaign) return;
  saving.value = true;
  try {
    if (mediaUploaderRef.value) await mediaUploaderRef.value.upload(props.campaignId ?? '');
    await campaignStore.updateCampign({
      id: campaign.id,
      worldId: campaign.worldId,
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
</script>

<style scoped lang="scss">
@use './settings-form';
</style>
