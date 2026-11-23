<template>
  <div class="panel-content">
    <div class="form-section">
      <div class="field-label">{{ $t('map.stageConfig.nameLabel') }}</div>
      <div class="field-hint">{{ $t('map.stageConfig.nameHint') }}</div>
      <q-input
        v-model="form.name" outlined dense dark color="primary" class="dialog-input q-mt-xs"
        maxlength="100"
        :aria-label="$t('map.stageConfig.nameLabel')"
        :rules="[(val) => !!val?.trim() || $t('map.stageForm.nameRequired')]"
      >
        <template #prepend><q-icon name="mdi-map-marker-radius-outline" color="primary" size="18px" /></template>
      </q-input>
    </div>

    <div class="form-section">
      <div class="field-label">{{ $t('map.stageConfig.levelLabel') }}</div>
      <div class="field-hint">{{ $t('map.stageConfig.levelHint') }}</div>
      <q-input
        v-model.number="form.level" type="number" outlined dense dark color="primary" class="dialog-input q-mt-xs"
        :aria-label="$t('map.stageConfig.levelLabel')"
        :rules="[(val) => levelRule(val, takenLevels, $t)]"
      >
        <template #prepend><q-icon name="mdi-stairs-up" color="primary" size="18px" /></template>
      </q-input>
    </div>

    <div class="form-section">
      <div class="field-label">{{ $t('map.stageConfig.dimsLabel') }}</div>
      <div class="field-hint">{{ $t('map.stageConfig.dimsHint') }}</div>
      <div class="row q-gutter-sm q-mt-xs">
        <q-input class="col dialog-input" v-model.number="form.width" type="number" :label="$t('map.stageConfig.width')" outlined dense dark color="primary" :rules="[(val) => stageSideRule(val, $t, false)]">
          <template #prepend><q-icon name="mdi-arrow-expand-horizontal" color="primary" size="18px" /></template>
        </q-input>
        <q-input class="col dialog-input" v-model.number="form.height" type="number" :label="$t('map.stageConfig.height')" outlined dense dark color="primary" :rules="[(val) => stageSideRule(val, $t, false)]">
          <template #prepend><q-icon name="mdi-arrow-expand-vertical" color="primary" size="18px" /></template>
        </q-input>
      </div>
    </div>

    <div class="form-section">
      <div class="field-label">{{ $t('map.stageConfig.bgLabel') }}</div>
      <div class="field-hint">{{ $t('map.stageConfig.bgHint') }}</div>
      <div class="image-picker-area">
        <q-btn no-caps dense icon="mdi-image-multiple" :label="$t('map.stageConfig.pickMap')" class="btn-pick-media" @click="emit('pick-image')" />
        <q-img
          v-if="form.mediaFileId"
          :src="mediaUrl(form.mediaFileId, true)"
          height="9rem" width="9rem"
          class="media-thumb"
        />
        <div v-else class="media-empty">
          <q-icon name="mdi-image-off-outline" size="28px" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { mediaUrl } from 'src/utils/mediaUrl';
import type { StageConfigForm } from './stageConfigForm';
import { levelRule, stageSideRule } from '../mapRules';

const form = defineModel<StageConfigForm>('form', { required: true });
defineProps<{ takenLevels: number[] }>();
const emit = defineEmits<{ 'pick-image': [] }>();
const { t: $t } = useI18n();
</script>

<style scoped lang="scss">
@use './stage-form';

.media-thumb {
  border-radius: 12px;
  border: 1px solid rgba(167, 139, 250, 0.20);
  flex-shrink: 0;
}
.media-empty {
  width: 9rem;
  height: 9rem;
  border-radius: 12px;
  border: 1px dashed rgba(167, 139, 250, 0.22);
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(165, 180, 252, 0.25);
}
</style>
