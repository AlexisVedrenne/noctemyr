<template>
  <q-dialog v-model="open">
    <div class="seuil-dialog seuil-dialog--narrow" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead
        :title="playlist ? t('game.playlistPanel.dialogRenameTitle') : t('game.playlistPanel.dialogCreateTitle')"
        icon="mdi-playlist-music"
        :title-id="titleId"
        @close="open = false"
      />
      <q-form class="seuil-dialog-form" @submit="submit">
        <div class="seuil-dialog-body">
          <q-input
            v-model="name"
            :label="t('game.playlistPanel.playlistNameLabel')"
            :placeholder="t('game.playlistPanel.playlistNamePlaceholder')"
            outlined dense stack-label autofocus
            maxlength="100"
          >
            <template #prepend><q-icon name="mdi-playlist-edit" size="18px" /></template>
          </q-input>
          <div v-if="error" class="dialog-error" role="alert">
            <q-icon name="mdi-alert-circle-outline" size="16px" />
            <span>{{ error }}</span>
          </div>
        </div>
        <div class="seuil-dialog-foot">
          <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('common.cancel')" :disable="saving" @click="open = false" />
          <q-btn
            unelevated no-caps type="submit"
            class="seuil-dialog-ok"
            :label="playlist ? t('common.save') : t('game.playlistPanel.submitBtn')"
            :disable="!name.trim()"
            :loading="saving"
          />
        </div>
      </q-form>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { PlaylistStore } from 'src/stores/playlist';
import { CampaignStore } from 'src/stores/campaign';
import type { PlaylistDto } from 'src/interfaces/api/playlist/playlistDto';
import { apiErrorMessage } from 'src/plugin/apiError';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';

/** Create a playlist, or rename `playlist` when given. Emits the created playlist. */
const props = defineProps<{ playlist: PlaylistDto | null }>();
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ created: [playlist: PlaylistDto] }>();

const { t } = useI18n();
const titleId = `pn-${Math.random().toString(36).slice(2, 8)}`;
const playlistStore = PlaylistStore();
const campaignStore = CampaignStore();
const name = ref('');
const saving = ref(false);
const error = ref('');

watch(open, (isOpen) => {
  if (!isOpen) return;
  name.value = props.playlist?.name ?? '';
  error.value = '';
});

/** A refusal or a failure stays in the dialog, with the name typed. */
async function submit() {
  const value = name.value.trim();
  const cid = campaignStore.currentCampaignId;
  if (!value || !cid || saving.value) return;
  error.value = '';
  saving.value = true;
  try {
    if (props.playlist) {
      await playlistStore.renamePlaylist(props.playlist.id, value);
    } else {
      const created = await playlistStore.createPlaylist(cid, value);
      if (created) emit('created', created);
    }
    open.value = false;
  } catch (e: unknown) {
    error.value = apiErrorMessage(e);
  } finally {
    saving.value = false;
  }
}
</script>
