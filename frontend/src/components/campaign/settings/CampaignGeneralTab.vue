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
          <q-input
            v-model="name"
            :label="$t('campaignSettings.general.nameLabel')"
            outlined dense dark color="primary" class="dialog-input"
            maxlength="100"
            :error="!name.trim()"
            :error-message="$t('campaignSettings.general.nameRequired')"
          >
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
          <q-toggle v-model="isPublic" color="primary" :aria-label="$t('campaignSettings.general.publicLabel')" />
        </div>
        <div class="form-section">
          <div class="field-label">{{ $t('ambiances.picker.label') }}</div>
          <div class="field-hint q-mb-sm">{{ $t('ambiances.picker.hint') }}</div>
          <AmbiancePicker v-model="ambiance" :preselected="preselected" />
        </div>
        <div v-if="error" class="dialog-error" role="alert">
          <q-icon name="mdi-alert-circle-outline" size="16px" />
          <span>{{ error }}</span>
        </div>
        <div class="row justify-end q-mt-sm">
          <q-btn
            no-caps class="btn-submit" icon="mdi-content-save-outline"
            :label="$t('campaignSettings.saveBtn')"
            :loading="saving" :disable="!name.trim()"
            @click="save"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { CampaignStore } from 'src/stores/campaign';
import { apiErrorMessage } from 'src/plugin/apiError';
import MediaUploader from 'src/components/media/MediaUploader.vue';
import AmbiancePicker from 'src/components/ambiance/AmbiancePicker.vue';
import { ambianceOf, defaultAmbianceFor, type AmbianceKey } from 'src/ambiances/catalog';

/** Cover, name, description, tags, visibility of the current campaign. */
const props = defineProps<{ campaignId: string | null }>();
/** Name being edited (shown in the dialog header). */
const name = defineModel<string>('name', { required: true });
/** True while something here differs from what was saved. */
const dirty = defineModel<boolean>('dirty', { default: false });
const { t: $t } = useI18n();
const campaignStore = CampaignStore();

const mediaUploaderRef = ref<InstanceType<typeof MediaUploader> | null>(null);
const c = campaignStore.currentCampaign;
const description = ref(c?.description ?? '');
const tags = ref<string[]>(c?.tags ? c.tags.split(',').map((tag) => tag.trim()).filter(Boolean) : []);
const isPublic = ref(c?.isPublic ?? false);
const coverMediaFileId = ref<string | null>(c?.cover?.id ?? null);
/** Ambiance shown: the campaign's own, otherwise its game system's. */
const ambiance = ref<AmbianceKey>(ambianceOf(c));
const preselected = defaultAmbianceFor(c?.gameSystemKey);
const saving = ref(false);
const error = ref('');

// Cover as the uploader shows it: a file waiting to be sent, or the current one (removed = null).
const coverPending = computed(() => !!mediaUploaderRef.value?.pendingFile);
const coverShown = computed(() => mediaUploaderRef.value?.currentMediaId ?? null);
const snapshot = () => JSON.stringify([name.value.trim(), description.value, tags.value, isPublic.value, ambiance.value]);
let initial = snapshot();
let initialCover = coverMediaFileId.value;

let initialAmbiance = ambiance.value;
watch([name, description, tags, isPublic, ambiance, coverPending, coverShown], () => {
  dirty.value = snapshot() !== initial || coverPending.value
    || (mediaUploaderRef.value ? coverShown.value !== initialCover : false);
}, { deep: true });

/** Saves; a refusal or a failure stays here, with what was entered. */
async function save() {
  const campaign = campaignStore.currentCampaign;
  if (!campaign || !name.value.trim()) return;
  error.value = '';
  saving.value = true;
  try {
    const uploaded = await mediaUploaderRef.value?.upload(props.campaignId ?? '');
    const cover = uploaded ?? coverShown.value;
    await campaignStore.updateCampign({
      id: campaign.id,
      worldId: campaign.worldId,
      name: name.value.trim(),
      description: description.value,
      tags: tags.value.join(','),
      isPublic: isPublic.value,
      coverMediaFileId: cover ?? undefined,
    });
    // Own route: PUT campaign would not keep it (see CampaignService.UpdateCampaignAmbiance).
    if (ambiance.value !== initialAmbiance) {
      await campaignStore.updateAmbiance(campaign.id ?? '', ambiance.value);
      initialAmbiance = ambiance.value;
    }
    coverMediaFileId.value = cover;
    initial = snapshot();
    initialCover = cover;
    dirty.value = false;
  } catch (e: unknown) {
    error.value = apiErrorMessage(e);
  } finally {
    saving.value = false;
  }
}
</script>

<style scoped lang="scss">
@use './settings-form';
</style>
