<template>
  <div class="cc-tab">
    <!-- The token on a piece of grid, as on the map: its cells, its image stretched to them, scale and opacity -->
    <section class="cc-section" aria-labelledby="cc-token">
      <div class="cc-section-head">
        <h3 id="cc-token" class="cc-section-title"><q-icon name="mdi-chess-pawn" size="18px" />{{ t('character.configDialog.appearance.tokenImageLabel') }}</h3>
        <p class="cc-hint">{{ t('character.configDialog.appearance.previewHint') }}</p>
      </div>
      <div class="cc-token">
        <div
          class="cc-grid"
          role="img"
          :aria-label="t('character.configDialog.appearance.previewLabel', { w: widthCells, h: heightCells })"
          :style="gridStyle"
        >
          <div class="cc-token-box" :style="tokenStyle">
            <img v-if="shownImage" :src="mediaUrl(shownImage, true)" alt="" :style="imageStyle" />
            <span v-else class="cc-token-empty" :style="{ opacity: form.tokenOpacity }">{{ initial }}</span>
          </div>
        </div>
        <div class="cc-token-actions">
          <q-btn no-caps unelevated class="seuil-dialog-ok" icon="mdi-image-multiple" :label="t('character.configDialog.general.chooseImage')" @click="emit('pick-token')" />
          <q-btn no-caps outline color="primary" icon="mdi-stamper" :label="t('character.configDialog.appearance.stampBtn')" @click="emit('stamp-token')" />
          <p class="cc-hint">{{ t('character.configDialog.appearance.tokenImageDesc') }}</p>
        </div>
      </div>
    </section>

    <section class="cc-section" aria-labelledby="cc-size">
      <div class="cc-section-head">
        <h3 id="cc-size" class="cc-section-title"><q-icon name="mdi-grid" size="18px" />{{ t('character.configDialog.appearance.gridSizeLabel') }}</h3>
        <p class="cc-hint">{{ t('character.configDialog.appearance.gridSizeDesc') }}</p>
      </div>
      <div class="cc-row">
        <q-input v-model.number="form.tokenWidthCells" dense outlined dark color="primary" type="number" :min="1" :label="t('character.configDialog.appearance.widthInput')" />
        <q-input v-model.number="form.tokenHeightCells" dense outlined dark color="primary" type="number" :min="1" :label="t('character.configDialog.appearance.heightInput')" />
      </div>
      <div class="cc-fields">
        <span class="cc-label">{{ t('character.configDialog.appearance.scaleLabel') }}</span>
        <div class="cc-slider">
          <q-slider v-model.number="form.tokenScaleRatio" :aria-label="t('character.configDialog.appearance.scaleLabel')" :min="0.1" :max="2" :step="0.05" color="primary" dark />
          <q-input v-model.number="form.tokenScaleRatio" :aria-label="t('character.configDialog.appearance.scaleLabel')" dense outlined dark color="primary" type="number" step="0.05" />
        </div>
        <p class="cc-hint">{{ t('character.configDialog.appearance.scaleDesc') }}</p>
      </div>
      <div class="cc-fields">
        <span class="cc-label">{{ t('character.configDialog.appearance.opacityLabel') }}</span>
        <div class="cc-slider">
          <q-slider v-model.number="form.tokenOpacity" :aria-label="t('character.configDialog.appearance.opacityLabel')" :min="0" :max="1" :step="0.05" color="primary" dark />
          <q-input v-model.number="form.tokenOpacity" :aria-label="t('character.configDialog.appearance.opacityLabel')" dense outlined dark color="primary" type="number" step="0.05" />
        </div>
        <p class="cc-hint">{{ t('character.configDialog.appearance.opacityDesc') }}</p>
      </div>
    </section>

    <section class="cc-section" aria-labelledby="cc-wardrobe">
      <div class="cc-section-head">
        <h3 id="cc-wardrobe" class="cc-section-title"><q-icon name="mdi-tshirt-crew-outline" size="18px" />{{ t('character.configDialog.appearance.wardrobeLabel') }}</h3>
        <p class="cc-hint">{{ t('character.configDialog.appearance.wardrobeDesc') }}</p>
      </div>
      <q-select
        v-model="form.wardrobeFolderId"
        :options="wardrobeOptions"
        :label="t('character.configDialog.appearance.wardrobeInput')"
        outlined dense dark color="primary"
        emit-value map-options clearable
        options-dark popup-content-class="sg-pop"
      >
        <template #prepend><q-icon name="mdi-folder-outline" size="18px" /></template>
        <template #no-option>
          <q-item><q-item-section class="text-caption">{{ t('character.configDialog.appearance.wardrobeEmpty') }}</q-item-section></q-item>
        </template>
      </q-select>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { mediaUrl } from 'src/utils/mediaUrl';
import type { MediaFolder } from 'src/components/media/mediaTypes';
import { flattenTree, type CharacterConfigForm } from './characterConfigForm';

/** Token image (with a preview on the grid), size, scale, opacity and wardrobe folder. */
const props = defineProps<{ mediaFolders: MediaFolder[] }>();
const form = defineModel<CharacterConfigForm>('form', { required: true });
const emit = defineEmits<{ 'pick-token': []; 'stamp-token': [] }>();
const { t } = useI18n();

const wardrobeOptions = computed(() => flattenTree<MediaFolder>(props.mediaFolders ?? [], (f) => f.subFolders ?? []));

// Preview: a grid one cell larger than the token on each side, at most 5 cells, cells of up to 40 px.
const clampCells = (v: unknown) => Math.min(8, Math.max(1, Math.round(Number(v) || 1)));
const widthCells = computed(() => clampCells(form.value.tokenWidthCells));
const heightCells = computed(() => clampCells(form.value.tokenHeightCells));
const cell = computed(() => Math.max(14, Math.min(40, Math.floor(168 / (Math.max(widthCells.value, heightCells.value) + 2)))));
const gridStyle = computed(() => ({
  '--cell': `${cell.value}px`,
  width: `${(widthCells.value + 2) * cell.value}px`,
  height: `${(heightCells.value + 2) * cell.value}px`,
}));
const tokenStyle = computed(() => ({
  left: `${cell.value}px`,
  top: `${cell.value}px`,
  width: `${widthCells.value * cell.value}px`,
  height: `${heightCells.value * cell.value}px`,
}));
// The map stretches the image to the token's cells, then applies the scale ratio from the centre.
const imageStyle = computed(() => ({
  opacity: Math.min(1, Math.max(0, Number(form.value.tokenOpacity) || 0)),
  transform: `scale(${Math.min(2, Math.max(0.1, Number(form.value.tokenScaleRatio) || 1))})`,
}));
// Like the map: no token image = the portrait.
const shownImage = computed(() => form.value.tokenMediaFileId || form.value.mediaFileId || null);
const initial = computed(() => (form.value.name.trim().charAt(0) || '?').toUpperCase());
</script>

<style scoped lang="scss">
@use './char-form';

.cc-token { display: flex; align-items: center; gap: 20px; flex-wrap: wrap; }
.cc-grid {
  position: relative;
  flex-shrink: 0;
  border-radius: 4px;
  overflow: hidden;
  background-color: var(--sd-night-0);
  background-image:
    linear-gradient(rgba(255, 255, 255, 0.08) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.08) 1px, transparent 1px);
  background-size: var(--cell) var(--cell);
  border: 1px solid var(--sd-line-soft);
}
.cc-token-box {
  position: absolute;
  display: grid;
  place-items: center;
  outline: 1px dashed var(--sd-gold-line);
  img { width: 100%; height: 100%; object-fit: fill; display: block; }
}
.cc-token-empty {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  background: var(--sd-night-2);
  font-family: var(--sd-display);
  font-size: 1.25rem;
  color: var(--sd-ink);
}
.cc-token-actions {
  flex: 1;
  min-width: 180px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}
</style>
