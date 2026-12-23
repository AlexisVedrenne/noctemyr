<template>
  <ul class="mt-grid" role="list">
    <li
      v-for="f in files"
      :key="f.id"
      class="mt-tile"
      :class="{ 'mt-tile--current': f.id === currentId, 'mt-tile--playing': playingId === f.id }"
    >
      <!-- Click = pick this file -->
      <button
        type="button"
        class="mt-pick"
        :aria-label="t('media.explorer.pickFile', { name: f.name })"
        :aria-current="f.id === currentId ? 'true' : undefined"
        @click="emit('select', f.id)"
      >
        <span class="mt-thumb">
          <span v-if="isAudio(f)" class="mt-audio" aria-hidden="true">
            <q-icon name="mdi-music-note" size="30px" />
          </span>
          <img v-else :src="mediaUrl(f.id, true)" alt="" loading="lazy" class="mt-img" />
        </span>
        <span class="mt-info">
          <span class="mt-name" :title="f.name">{{ f.name }}</span>
          <span class="mt-size">{{ humanSize(f.size) }}</span>
        </span>
      </button>

      <span v-if="f.id === currentId" class="mt-current">{{ t('media.explorer.current') }}</span>

      <!-- Sounds: listen before picking -->
      <button
        v-if="isAudio(f)"
        type="button"
        class="mt-listen"
        :aria-label="playingId === f.id ? t('media.explorer.stopListenName', { name: f.name }) : t('media.explorer.listenName', { name: f.name })"
        :aria-pressed="playingId === f.id"
        @click="toggle(f.id)"
      >
        <q-icon :name="playingId === f.id ? 'mdi-stop' : 'mdi-play'" size="18px" />
        <q-tooltip class="mt-pop" :delay="300">{{ playingId === f.id ? t('media.explorer.stopListen') : t('media.explorer.listen') }}</q-tooltip>
      </button>

      <!-- Hover / focus: resource star (always shown when on), delete -->
      <div class="mt-acts">
        <button
          type="button"
          class="mt-act mt-star"
          :class="{ 'mt-star--on': f.isResource }"
          :aria-label="f.isResource ? t('media.explorer.unpinName', { name: f.name }) : t('media.explorer.pinName', { name: f.name })"
          :aria-pressed="!!f.isResource"
          @click="emit('toggle-resource', f.id)"
        >
          <q-icon :name="f.isResource ? 'mdi-star' : 'mdi-star-outline'" size="16px" />
          <q-tooltip class="mt-pop" :delay="300">{{ f.isResource ? t('media.explorer.unpin') : t('media.explorer.pin') }}</q-tooltip>
        </button>
        <button
          v-if="deletable"
          type="button"
          class="mt-act mt-act--danger"
          :aria-label="t('media.explorer.deleteFileName', { name: f.name })"
          @click="emit('delete', f.id)"
        >
          <q-icon name="mdi-delete-outline" size="16px" />
          <q-tooltip class="mt-pop" :delay="300">{{ t('media.explorer.delete') }}</q-tooltip>
        </button>
      </div>
    </li>
  </ul>
</template>

<script setup lang="ts">
import { onBeforeUnmount } from 'vue';
import { useI18n } from 'vue-i18n';
import { mediaUrl } from 'src/utils/mediaUrl';
import { humanSize, isAudio } from 'src/utils/mediaFile';
import { useAudioPreview } from 'src/composables/audio/useAudioPreview';

export interface MediaTile {
  id: string;
  name: string;
  size: number | null | undefined;
  mimeType: string | null | undefined;
  isResource: boolean;
}

/** File tiles of the media picker (folder files, resources): click = pick, listen, star, delete. */
withDefaults(defineProps<{
  files: MediaTile[];
  /** File already chosen in the form: marked "Current". */
  currentId?: string | null | undefined;
  deletable?: boolean;
}>(), { currentId: null, deletable: true });
const emit = defineEmits<{ select: [id: string]; 'toggle-resource': [id: string]; delete: [id: string] }>();

const { t } = useI18n();
const { playingId, toggle, stop } = useAudioPreview();
onBeforeUnmount(stop);
</script>

<style scoped lang="scss">
.mt-grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 10px;
}
.mt-tile {
  position: relative;
  border: 1px solid var(--sd-line-soft);
  border-radius: 6px;
  background: rgba(4, 8, 15, 0.45);
  overflow: hidden;
  transition: border-color 0.12s;

  &:hover, &:focus-within { border-color: rgba(255, 255, 255, 0.22); }
  &--current, &--current:hover { border-color: var(--sd-gold); box-shadow: 0 0 0 1px var(--sd-gold); }
}
.mt-pick {
  width: 100%;
  display: flex;
  flex-direction: column;
  padding: 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;

  &:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: -2px; }
}
.mt-thumb { display: block; height: 110px; background: #04080F; overflow: hidden; }
.mt-img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform 0.2s ease; }
.mt-tile:hover .mt-img { transform: scale(1.04); }
.mt-audio { width: 100%; height: 100%; display: grid; place-items: center; color: var(--sd-gold-line); background: radial-gradient(circle at 50% 45%, rgba(253, 200, 0, 0.08), transparent 70%); }
.mt-tile--playing .mt-audio { color: var(--sd-gold); }
.mt-info { display: flex; flex-direction: column; gap: 2px; padding: 7px 9px 8px; border-top: 1px solid var(--sd-line-soft); }
.mt-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.75rem; color: var(--sd-ink); }
.mt-size { font-size: 0.6875rem; color: var(--sd-ink-muted); }

.mt-current {
  position: absolute;
  left: 6px;
  top: 6px;
  padding: 0 7px;
  border-radius: 10px;
  background: var(--sd-gold);
  color: #111827;
  font-size: 0.6875rem;
  line-height: 20px;
  pointer-events: none;
}
.mt-listen {
  position: absolute;
  left: 50%;
  top: 55px;
  transform: translate(-50%, -50%);
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 1px solid var(--sd-gold-line);
  border-radius: 50%;
  background: #0A1630;
  color: var(--sd-gold);
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.12s, background 0.12s;

  &:hover { background: var(--sd-gold); color: #111827; }
  &:focus-visible { opacity: 1; outline: 2px solid var(--sd-gold); outline-offset: 2px; }
}
.mt-tile:hover .mt-listen, .mt-tile--playing .mt-listen { opacity: 1; }

.mt-acts {
  position: absolute;
  right: 5px;
  top: 5px;
  display: flex;
  gap: 2px;
}
.mt-act {
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: rgba(4, 8, 15, 0.85);
  color: var(--sd-ink);
  cursor: pointer;
  opacity: 0;
  transition: opacity 0.12s, color 0.12s;

  &:hover { color: var(--sd-gold); }
  &:focus-visible { opacity: 1; outline: 2px solid var(--sd-gold); outline-offset: -2px; }
  &--danger:hover { color: #F87171; }
}
.mt-tile:hover .mt-act, .mt-tile:focus-within .mt-act, .mt-star--on { opacity: 1; }
.mt-star--on { color: var(--sd-gold); }
</style>

<style>
/* Tooltips are mounted in <body>, outside the window base */
.mt-pop { background: #0A1630; color: #F3F5FA; border: 1px solid rgba(253, 200, 0, 0.18); font-family: 'IBM Plex Mono', ui-monospace, monospace; font-size: 0.75rem; }
</style>
