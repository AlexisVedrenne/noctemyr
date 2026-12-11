<template>
  <q-dialog ref="dialogRef" no-backdrop-dismiss @hide="onDialogHide">
    <div class="seuil-dialog world-dialog" role="dialog" :aria-labelledby="titleId">
    <!-- Inside the div: Quasar only gives pointer events to a div child of the dialog -->
    <q-form class="seuil-dialog-form" @submit="submitForm">

      <SeuilDialogHead
        :title="isEdit ? $t('world.form.titleEdit') : $t('world.form.titleCreate')"
        :title-id="titleId"
        icon="mdi-earth"
        @close="onDialogCancel"
      />

      <div class="seuil-dialog-body">

        <!-- Nom -->
        <q-input
          v-model="form.name"
          :label="$t('world.form.nameLabel')"
          outlined dense dark
          color="primary"
          class="dialog-input"
          :error="!!errors.name"
          :error-message="errors.name"
          autofocus
          @update:model-value="errors.name = ''"
        >
          <template #prepend>
            <q-icon name="mdi-earth" color="primary" size="18px" />
          </template>
        </q-input>

        <!-- Description -->
        <q-input
          v-model="form.description"
          :label="$t('world.form.descriptionLabel')"
          type="textarea"
          outlined dark
          color="primary"
          autogrow
          class="dialog-input"
        >
          <template #prepend>
            <q-icon name="mdi-text-box-outline" color="primary" size="18px" />
          </template>
        </q-input>

        <!-- Cover: uploaded once the world exists (right after creating it) -->
        <div class="cover-group">
          <div class="field-label">{{ $t('world.form.coverLabel') }} <span class="field-hint">{{ $t('world.form.coverHint') }}</span></div>
          <div class="cover-wrapper">
            <MediaUploader
              ref="mediaUploaderRef"
              entityType="World"
              :mediaId="form.cover?.id ?? undefined"
            />
          </div>
        </div>

        <div v-if="submitError" class="dialog-error" role="alert">
          <q-icon name="mdi-alert-circle-outline" size="18px" />
          <span>{{ submitError }}</span>
        </div>
      </div>

      <div class="seuil-dialog-foot">
        <q-btn flat no-caps class="seuil-dialog-cancel" :label="$t('common.cancel')" @click="onDialogCancel" />
        <q-btn
          no-caps unelevated
          :label="isEdit ? $t('world.form.submitEdit') : $t('world.form.submitCreate')"
          :loading="loading"
          :disable="loading"
          class="seuil-dialog-ok"
          type="submit"
        />
      </div>

    </q-form>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDialogPluginComponent } from 'quasar';
import { WorldStore } from 'src/stores/world';
import type { WorldDto } from 'src/interfaces/api/world/worldDto';
import session from 'src/plugin/localStorage';
import MediaUploader from 'src/components/media/MediaUploader.vue';
import { apiErrorMessage } from 'src/plugin/apiError';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';

type MediaUploaderInstance = InstanceType<typeof MediaUploader>;

const props = defineProps<{
  onSubmit?: (data: WorldDto) => Promise<void> | void;
  world?: WorldDto | null;
  mode?: 'create' | 'edit';
}>();

defineEmits([...useDialogPluginComponent.emits]);

const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();

const { t } = useI18n();
const titleId = `world-form-${Math.random().toString(36).slice(2, 8)}`;
const worldStore = WorldStore();
const loading = ref(false);
const localSession = ref();
const form = ref<WorldDto>({ name: '', description: '', owner: { id: '' } });
const isEdit = computed(() => props.mode === 'edit' || !!props.world?.id);
const mediaUploaderRef = ref<MediaUploaderInstance | null>(null);
const errors = ref({ name: '' });
const submitError = ref('');

onMounted(() => {
  localSession.value = session.getUser();
  if (props.world) {
    form.value = {
      id: props.world.id,
      name: props.world.name || '',
      description: props.world.description || '',
      owner: props.world.owner,
      cover: props.world.cover,
      campaigns: props.world.campaigns,
      updatedAt: props.world.updatedAt,
      createdAt: props.world.createdAt,
    } as WorldDto;
  }
});

function validate() {
  errors.value = { name: '' };
  if (!form.value.name?.trim()) errors.value.name = t('world.form.errorName');
  return !errors.value.name;
}

async function submitForm() {
  if (!validate()) return;
  submitError.value = '';
  try {
    loading.value = true;
    if (isEdit.value && form.value.id) {
      const worldId = form.value.id;
      if (mediaUploaderRef.value) await mediaUploaderRef.value.upload(worldId);
      await worldStore.updateWorld(form.value);
    } else {
      form.value.owner!.id = localSession.value.id;
      const id = await worldStore.createWorld(form.value);
      // The cover needs the world's id: sent right after the creation.
      if (id && mediaUploaderRef.value) {
        await mediaUploaderRef.value.upload(id);
        await worldStore.fetchAll();
      }
    }
    onDialogOK();
  } catch (e: unknown) {
    // The dialog stays open with what was typed.
    submitError.value = apiErrorMessage(e);
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.field-label { margin-bottom: 8px; font-size: 0.75rem; letter-spacing: 0.1em; text-transform: uppercase; color: var(--sd-ink-muted); }
.field-hint { text-transform: none; letter-spacing: 0; }
</style>
