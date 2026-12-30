<template>
  <div class="media-uploader">
    <!-- ===== PREVIEW EN ATTENTE ===== -->

    <!-- IMAGE -->
    <q-card
      v-if="pendingPreviewUrl && isImage"
      dark flat bordered class="q-mb-sm"
    >
      <div class="row justify-center q-my-md">
        <q-img :src="pendingPreviewUrl" width="10rem" class="bg-grey-9" />
      </div>
      <div class="text-caption text-grey-5 q-px-sm q-pb-xs text-center">
        {{ $t('media.uploader.previewPending') }}
      </div>
    </q-card>

    <!-- PDF -->
    <q-card
      v-else-if="pendingFile && isPdf"
      dark flat bordered class="q-mb-sm"
    >
      <div class="column items-center q-my-md">
        <q-icon name="picture_as_pdf" size="4rem" color="red" />
        <div class="text-caption q-mt-sm">
          {{ pendingFile.name }}
        </div>
      </div>
      <div class="text-caption text-grey-5 q-px-sm q-pb-xs text-center">
        {{ $t('media.uploader.pdfPending') }}
      </div>
    </q-card>

    <!-- ===== MEDIA EXISTANT ===== -->

    <!-- IMAGE -->
    <q-card
      v-else-if="currentMediaId && isImage"
      dark flat bordered class="q-mb-sm"
    >
      <div class="row justify-center q-my-md">
        <q-img
          :src="mediaUrl(currentMediaId, true)"
          width="8rem"
          class="bg-grey-9"
        >
          <q-badge floating>
            <q-btn
              icon="close"
              color="negative"
              dense
              size="sm"
              :aria-label="$t('common.tooltipDelete')"
              @click="removeMedia"
            />
          </q-badge>
        </q-img>
      </div>
    </q-card>

    <!-- PDF -->
    <q-card
      v-else-if="currentMediaId && isPdf"
      dark flat bordered class="q-mb-sm"
    >
      <div class="column items-center q-my-md">
        <div class="row justify-end q-mb-md">
        <q-btn
          flat
          dense
          icon="close"
          color="negative"
          @click="removeMedia"
        />
        </div>

        <q-icon name="picture_as_pdf" size="4rem" color="red" />
        <q-btn
          flat
          dense
          no-caps
          :label="$t('media.uploader.openPdf')"
          @click="openPdf(currentMediaId)"
        />

      </div>
    </q-card>

    <!-- ===== INPUT ===== -->

    <q-file
      v-if="!currentMediaId"
      v-model="pendingFile"
      :label="isPdf ? $t('media.uploader.choosePdf') : $t('media.uploader.chooseImage')"
      :accept="typeMedia"
      outlined
      dense
      dark
      clearable
    >
      <template #prepend>
        <q-icon :name="isPdf ? 'picture_as_pdf' : 'image'" />
      </template>
    </q-file>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, computed, onBeforeUnmount } from 'vue';
import { MediaStore } from 'src/stores/media';
import { mediaUrl, openMedia } from 'src/utils/mediaUrl';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';

const props = withDefaults(defineProps<{
  entityType: string;
  mediaId?: string | undefined;
  typeMedia?: "image/*" | ".pdf";
}>(), {
  typeMedia: "image/*"
});

const mediaStore = MediaStore();

const pendingFile = ref<File | null>(null);
const currentMediaId = ref<string | undefined>(props.mediaId);

// 🔹 Helpers
const isImage = computed(() => props.typeMedia === "image/*");
const isPdf = computed(() => props.typeMedia === ".pdf");

// 🔹 Preview uniquement pour images
let _prevPreviewUrl: string | null = null;
const pendingPreviewUrl = computed(() => {
  if (_prevPreviewUrl) {
    URL.revokeObjectURL(_prevPreviewUrl);
    _prevPreviewUrl = null;
  }
  if (pendingFile.value && isImage.value) {
    _prevPreviewUrl = URL.createObjectURL(pendingFile.value);
    return _prevPreviewUrl;
  }
  return null;
});

onBeforeUnmount(() => {
  if (_prevPreviewUrl) URL.revokeObjectURL(_prevPreviewUrl);
});

// 🔹 Sync props → state
watch(
  () => props.mediaId,
  (v) => {
    currentMediaId.value = v;
  }
);

async function openPdf(id: string) {
  try { await openMedia(mediaUrl(id)); } catch (e) { notify.errorNotify(apiErrorMessage(e)); }
}

// 🔹 Remove
function removeMedia() {
  currentMediaId.value = undefined;
}

// 🔹 Upload
async function upload(entityId: string): Promise<string | undefined> {
  if (!pendingFile.value) return undefined;

  const result = await mediaStore.uploadLinkedFile(
    pendingFile.value,
    entityId,
    props.entityType
  );

  if (result) {
    currentMediaId.value = result.id;
    pendingFile.value = null;
    return result.id;
  }

  return undefined;
}

// currentMediaId: the file shown (undefined once removed); pendingFile: picked, not sent yet.
defineExpose({ upload, currentMediaId, pendingFile });
</script>

<style scoped>
@media (max-width: 1023px) {
  /* Touch targets sur les boutons de suppression */
  :deep(.q-btn--dense) {
    min-width: 40px;
    min-height: 40px;
  }

  /* Aperçu image plus lisible sur petit écran */
  :deep(.q-img) {
    width: 100% !important;
    max-width: 12rem;
  }
}
</style>
