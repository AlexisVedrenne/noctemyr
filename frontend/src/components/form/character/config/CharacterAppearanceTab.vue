<template>
  <div>
    <div class="field-group">
      <div class="field-label">{{ t('character.configDialog.appearance.tokenImageLabel') }}</div>
      <div class="field-desc">{{ t('character.configDialog.appearance.tokenImageDesc') }}</div>
      <div class="image-picker">
        <q-img
          v-if="form.tokenMediaFileId"
          :src="mediaUrl(form.tokenMediaFileId, true)"
          class="image-thumb"
        />
        <div v-else class="image-thumb image-thumb--empty">
          <q-icon name="mdi-chess-pawn" size="32px" color="grey-6" />
        </div>
        <q-btn
          no-caps unelevated
          color="primary"
          icon="mdi-image-multiple"
          :label="t('character.configDialog.general.chooseImage')"
          size="sm"
          class="q-mt-xs"
          @click="emit('pick-token')"
        />
        <q-btn
          no-caps outline
          color="primary"
          icon="mdi-stamper"
          :label="t('character.configDialog.appearance.stampBtn')"
          size="sm"
          class="q-mt-xs"
          @click="emit('stamp-token')"
        />
      </div>
    </div>

    <div class="field-group">
      <div class="field-label">{{ t('character.configDialog.appearance.gridSizeLabel') }}</div>
      <div class="field-desc">{{ t('character.configDialog.appearance.gridSizeDesc') }}</div>
      <div class="fields-row q-mt-sm">
        <q-input
          v-model.number="form.tokenWidthCells"
          dense outlined dark color="primary"
          type="number" :label="t('character.configDialog.appearance.widthInput')"
          class="dialog-input"
        />
        <q-input
          v-model.number="form.tokenHeightCells"
          dense outlined dark color="primary"
          type="number" :label="t('character.configDialog.appearance.heightInput')"
          class="dialog-input"
        />
      </div>
    </div>

    <div class="field-group">
      <div class="field-label">{{ t('character.configDialog.appearance.scaleLabel') }}</div>
      <div class="field-desc">{{ t('character.configDialog.appearance.scaleDesc') }}</div>
      <div class="slider-row q-mt-sm">
        <q-slider v-model.number="form.tokenScaleRatio" :aria-label="t('character.configDialog.appearance.scaleLabel')" :min="0.1" :max="2" :step="0.05" color="primary" dark class="slider-track" />
        <q-input v-model.number="form.tokenScaleRatio" :aria-label="t('character.configDialog.appearance.scaleLabel')" dense outlined dark color="primary" type="number" class="dialog-input slider-input" />
      </div>
    </div>

    <div class="field-group">
      <div class="field-label">{{ t('character.configDialog.appearance.opacityLabel') }}</div>
      <div class="field-desc">{{ t('character.configDialog.appearance.opacityDesc') }}</div>
      <div class="slider-row q-mt-sm">
        <q-slider v-model.number="form.tokenOpacity" :aria-label="t('character.configDialog.appearance.opacityLabel')" :min="0" :max="1" :step="0.05" color="primary" dark class="slider-track" />
        <q-input v-model.number="form.tokenOpacity" :aria-label="t('character.configDialog.appearance.opacityLabel')" dense outlined dark color="primary" type="number" class="dialog-input slider-input" />
      </div>
    </div>

    <div class="field-group">
      <div class="field-label">{{ t('character.configDialog.appearance.wardrobeLabel') }}</div>
      <div class="field-desc">{{ t('character.configDialog.appearance.wardrobeDesc') }}</div>
      <q-select
        v-model="form.wardrobeFolderId"
        :options="wardrobeOptions"
        :label="t('character.configDialog.appearance.wardrobeInput')"
        outlined dense dark color="primary"
        emit-value map-options
        clearable
        class="dialog-input q-mt-sm"
      >
        <template #prepend>
          <q-icon name="mdi-tshirt-crew" color="primary" size="18px" />
        </template>
        <template #no-option>
          <q-item>
            <q-item-section class="text-grey-5 text-caption">{{ t('character.configDialog.appearance.wardrobeEmpty') }}</q-item-section>
          </q-item>
        </template>
      </q-select>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { mediaUrl } from 'src/utils/mediaUrl';
import type { MediaFolder } from 'src/components/media/mediaTypes';
import { flattenTree, type CharacterConfigForm } from './characterConfigForm';

/** Token image, size, scale, opacity and wardrobe folder (one of the character's media folders). */
const props = defineProps<{ mediaFolders: MediaFolder[] }>();
const form = defineModel<CharacterConfigForm>('form', { required: true });
const emit = defineEmits<{ 'pick-token': []; 'stamp-token': [] }>();
const { t } = useI18n();

const wardrobeOptions = computed(() => flattenTree<MediaFolder>(props.mediaFolders ?? [], (f) => f.subFolders ?? []));
</script>

<style scoped lang="scss">
@use './char-form';
</style>
