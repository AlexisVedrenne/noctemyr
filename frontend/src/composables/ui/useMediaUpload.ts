import { ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { MediaStore } from 'src/stores/media';
import notify from 'src/plugin/notify';
import loading from 'src/plugin/loading';

const AUDIO_EXT = /\.(mp3|ogg|wav|flac|m4a|aac|opus|weba|webm)$/i;
const IMAGE_EXT = /\.(png|jpe?g|gif|bmp|webp|svg)$/i;
const MAX_UPLOAD_BYTES = 100 * 1024 * 1024; // 100 MB, same limit as the server

/** Does the file match an `accept` attribute ("image/*", "audio/*", ".png", "image/png"...)? */
export function matchesAccept(file: File, accept: string): boolean {
  return accept.split(',').some((token) => {
    const pattern = token.trim();
    if (pattern.endsWith('/*')) {
      const category = pattern.slice(0, -2); // 'audio' | 'image' | ...
      if (file.type) return file.type.startsWith(category + '/');
      if (category === 'audio') return AUDIO_EXT.test(file.name);
      if (category === 'image') return IMAGE_EXT.test(file.name);
      return false;
    }
    if (pattern.startsWith('.')) return file.name.toLowerCase().endsWith(pattern.toLowerCase());
    return file.type === pattern;
  });
}

/**
 * Uploads into a media folder, from a file picker or an OS drag & drop on a zone.
 * Files not matching `accept` or over 100 MB are refused with a notification.
 */
export function useMediaUpload(opts: {
  accept: () => string;
  /** Folder that receives dropped files; drop is refused without one. */
  dropFolderId: () => string | null;
  onUploaded: () => void;
}) {
  const { t } = useI18n();
  const mediaStore = MediaStore();

  async function uploadFiles(files: File[], folderId: string) {
    const accepted = files.filter((f) => matchesAccept(f, opts.accept()));
    if (!accepted.length) {
      notify.errorNotify(t('media.explorer.unsupportedFormat'));
      return;
    }
    const oversized = accepted.filter((f) => f.size > MAX_UPLOAD_BYTES);
    if (oversized.length) {
      notify.errorNotify(t('media.explorer.tooBig', { names: oversized.map((f) => f.name).join(', ') }));
      return;
    }
    try {
      loading.showLoading(t('media.explorer.importing'));
      for (const file of accepted) {
        const form = new FormData();
        form.append('file', file);
        form.append('folderId', folderId);
        await mediaStore.upload(form);
      }
      opts.onUploaded();
    } finally {
      loading.hideLoading();
    }
  }

  // Counter rather than a boolean: dragenter / dragleave also fire on every child element.
  const dragCounter = ref(0);
  const isDragOver = computed(() => dragCounter.value > 0 && !!opts.dropFolderId());

  function onDragEnter(e: DragEvent) {
    e.preventDefault();
    dragCounter.value++;
  }

  function onDragOver(e: DragEvent) {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = opts.dropFolderId() ? 'copy' : 'none';
  }

  function onDragLeave() {
    dragCounter.value--;
  }

  async function onDrop(e: DragEvent) {
    e.preventDefault();
    dragCounter.value = 0;
    const folderId = opts.dropFolderId();
    if (!folderId || !e.dataTransfer?.files.length) return;
    await uploadFiles(Array.from(e.dataTransfer.files), folderId);
  }

  return { uploadFiles, isDragOver, onDragEnter, onDragOver, onDragLeave, onDrop };
}
