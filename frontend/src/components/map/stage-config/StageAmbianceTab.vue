<template>
  <div class="panel-content">

    <!-- Visuel -->
    <div class="ambiance-section-title">{{ $t('map.stageConfig.visualTitle') }}</div>

    <StageColorField
      v-model="form.ambientColor"
      :label="$t('map.stageConfig.dominantColorLabel')"
      :hint="$t('map.stageConfig.dominantColorHint')"
    />

    <div class="form-section">
      <div class="field-label">{{ $t('map.stageConfig.brightnessLabel') }}</div>
      <div class="field-hint">{{ $t('map.stageConfig.brightnessHint') }}</div>
      <div class="slider-row q-mt-xs">
        <q-slider v-model.number="form.ambientBrightness" :min="0" :max="1" :step="0.05" color="primary" class="slider-track" />
        <span class="slider-val">{{ Math.round(form.ambientBrightness * 100) }}%</span>
      </div>
    </div>

    <div class="form-section">
      <div class="field-label">{{ $t('map.stageConfig.saturationLabel') }}</div>
      <div class="field-hint">{{ $t('map.stageConfig.saturationHint') }}</div>
      <div class="slider-row q-mt-xs">
        <q-slider v-model.number="form.ambientSaturation" :min="0" :max="2" :step="0.1" color="primary" class="slider-track" />
        <span class="slider-val">{{ form.ambientSaturation.toFixed(1) }}</span>
      </div>
    </div>

    <!-- Séparateur Son -->
    <div class="ambiance-section-divider" />
    <div class="ambiance-section-title">{{ $t('map.stageConfig.soundTitle') }}</div>

    <div class="form-section">
      <div class="field-label">{{ $t('map.stageConfig.audioSourceLabel') }}</div>
      <div class="field-hint">{{ $t('map.stageConfig.audioSourceHint') }}</div>
      <div class="audio-source-pills q-mt-sm">
        <button
          v-for="opt in audioSourceOptions"
          :key="opt.value"
          class="audio-pill"
          :class="{ 'audio-pill--active': form.audioSource === opt.value }"
          @click="form.audioSource = opt.value"
        >
          <q-icon :name="opt.icon" size="14px" class="q-mr-xs" />
          {{ opt.label }}
        </button>
      </div>
    </div>

    <!-- Fichier audio -->
    <div v-if="form.audioSource === 'file'" class="form-section">
      <div class="field-label">{{ $t('map.stageConfig.audioFileLabel') }}</div>
      <div class="field-hint">{{ $t('map.stageConfig.audioFileHint') }}</div>
      <div class="image-picker-area q-mt-xs">
        <q-btn no-caps dense icon="mdi-music-box-outline" :label="$t('map.stageConfig.pickFile')" class="btn-pick-media" @click="emit('pick-audio')" />
        <div v-if="form.ambientAudioFileId" class="audio-selected-badge">
          <q-icon name="mdi-music-note" size="16px" color="primary" />
          <span class="audio-selected-name">{{ $t('map.stageConfig.fileSelected') }}</span>
          <q-btn flat round dense icon="mdi-close" size="xs" color="grey-5" @click="form.ambientAudioFileId = undefined" />
        </div>
        <div v-else class="audio-empty">
          <q-icon name="mdi-music-off" size="24px" />
        </div>
      </div>
    </div>

    <!-- YouTube -->
    <div v-if="form.audioSource === 'youtube'" class="form-section">
      <div class="field-label">{{ $t('map.stageConfig.youtubeLabel') }}</div>
      <div class="field-hint">{{ $t('map.stageConfig.youtubeHint') }}</div>
      <q-input
        v-model="form.ambientAudioYoutubeUrl"
        outlined dense dark color="primary"
        placeholder="https://www.youtube.com/watch?v=..."
        class="dialog-input q-mt-xs"
        clearable
      >
        <template #prepend><q-icon name="mdi-youtube" color="red-4" size="18px" /></template>
      </q-input>
      <div v-if="youtubeVideoId" class="youtube-preview q-mt-sm">
        <img
          :src="`https://img.youtube.com/vi/${youtubeVideoId}/mqdefault.jpg`"
          class="youtube-thumb"
          alt="thumbnail"
        />
        <span class="youtube-id">{{ $t('map.stageConfig.youtubeId', { id: youtubeVideoId }) }}</span>
      </div>
    </div>

    <!-- Options audio (visible si source sélectionnée) -->
    <template v-if="form.audioSource !== 'none'">
      <div class="form-section">
        <div class="toggle-row">
          <div>
            <div class="field-label">{{ $t('map.stageConfig.loopLabel') }}</div>
            <div class="field-hint">{{ $t('map.stageConfig.loopHint') }}</div>
          </div>
          <q-toggle v-model="form.ambientAudioLoop" color="primary" />
        </div>
      </div>

      <div class="form-section">
        <div class="field-label">{{ $t('map.stageConfig.volumeLabel') }}</div>
        <div class="field-hint">{{ $t('map.stageConfig.volumeHint') }}</div>
        <div class="slider-row q-mt-xs">
          <q-slider v-model.number="form.ambientVolume" :min="0" :max="1" :step="0.05" color="primary" class="slider-track" />
          <span class="slider-val">{{ Math.round(form.ambientVolume * 100) }}%</span>
        </div>
      </div>
    </template>

  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { AudioSource, StageConfigForm } from './stageConfigForm';
import StageColorField from './StageColorField.vue';

const form = defineModel<StageConfigForm>('form', { required: true });
const emit = defineEmits<{ 'pick-audio': [] }>();
const { t } = useI18n();
const $t = t;

const audioSourceOptions = computed((): { value: AudioSource; label: string; icon: string }[] => [
  { value: 'none', label: t('map.stageConfig.audioNone'), icon: 'mdi-volume-off' },
  { value: 'file', label: t('map.stageConfig.audioFile'), icon: 'mdi-music-box-outline' },
  { value: 'youtube', label: 'YouTube', icon: 'mdi-youtube' },
]);

const youtubeVideoId = computed(() => {
  const url = form.value.ambientAudioYoutubeUrl;
  if (!url) return null;
  const m = url.match(/(?:v=|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m?.[1] ?? null;
});
</script>

<style scoped lang="scss">
@use './stage-form';

/* Ambiance section separators */
.ambiance-section-title {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(165, 180, 252, 0.40);
  font-family: 'Inter', sans-serif;
}
.ambiance-section-divider {
  height: 1px;
  background: rgba(167, 139, 250, 0.10);
  margin: 4px 0;
}

/* Audio source pills */
.audio-source-pills {
  display: flex;
  gap: 8px;
}
.audio-pill {
  display: flex;
  align-items: center;
  padding: 6px 14px;
  border-radius: 20px;
  border: 1px solid rgba(167, 139, 250, 0.20);
  background: rgba(255, 255, 255, 0.03);
  color: rgba(165, 180, 252, 0.55);
  font-size: 13px;
  font-family: 'Inter', sans-serif;
  cursor: pointer;
  transition: all 150ms;

  &:hover { border-color: rgba(167, 139, 250, 0.40); color: rgba(165, 180, 252, 0.85); }

  &--active {
    border-color: rgba(99, 102, 241, 0.60);
    background: rgba(99, 102, 241, 0.15);
    color: #A78BFA;
  }
}
.audio-selected-badge {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  background: rgba(99, 102, 241, 0.10);
  border: 1px solid rgba(99, 102, 241, 0.25);
  border-radius: 8px;
  font-size: 13px;
  color: rgba(165, 180, 252, 0.80);
  font-family: 'Inter', sans-serif;
}
.audio-selected-name {
  flex: 1;
  font-size: 12px;
}
.audio-empty {
  width: 80px;
  height: 44px;
  border-radius: 8px;
  border: 1px dashed rgba(167, 139, 250, 0.22);
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(165, 180, 252, 0.25);
}
.youtube-preview {
  display: flex;
  align-items: center;
  gap: 12px;
}
.youtube-thumb {
  width: 120px;
  height: 68px;
  object-fit: cover;
  border-radius: 6px;
  border: 1px solid rgba(167, 139, 250, 0.20);
  flex-shrink: 0;
}
.youtube-id {
  font-size: 12px;
  font-family: 'JetBrains Mono', 'Consolas', monospace;
  color: rgba(165, 180, 252, 0.55);
}
</style>
