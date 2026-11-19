<template>
  <q-dialog v-model="open">
    <div class="noc-dialog">
      <div class="noc-dialog__bar" />
      <div class="noc-dialog__header">
        <div class="noc-dialog__icon">
          <q-icon name="mdi-playlist-music" size="16px" />
        </div>
        <span class="noc-dialog__title">{{ playlist ? t('game.playlistPanel.dialogRenameTitle') : t('game.playlistPanel.dialogCreateTitle') }}</span>
        <q-btn flat round dense size="sm" icon="mdi-close" color="blue-grey-3" @click="open = false" />
      </div>
      <div class="noc-dialog__body">
        <q-input
          v-model="name"
          outlined dense dark color="primary"
          :label="t('game.playlistPanel.playlistNameLabel')"
          class="dialog-input"
          @keyup.enter="submit"
          autofocus
        >
          <template #prepend>
            <q-icon name="mdi-playlist-edit" color="primary" size="16px" />
          </template>
        </q-input>
      </div>
      <div class="noc-dialog__footer">
        <button class="btn-cancel" @click="open = false">{{ t('common.cancel') }}</button>
        <q-btn no-caps unelevated :label="t('game.playlistPanel.submitBtn')" class="btn-submit" :disable="!name.trim()" @click="submit" />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { PlaylistStore } from 'src/stores/playlist';
import { CampaignStore } from 'src/stores/campaign';
import type { PlaylistDto } from 'src/interfaces/api/playlist/playlistDto';

/** Create a playlist, or rename `playlist` when given. Emits the created playlist. */
const props = defineProps<{ playlist: PlaylistDto | null }>();
const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ created: [playlist: PlaylistDto] }>();

const { t } = useI18n();
const playlistStore = PlaylistStore();
const campaignStore = CampaignStore();
const name = ref('');

watch(open, (isOpen) => {
  if (isOpen) name.value = props.playlist?.name ?? '';
});

async function submit() {
  const value = name.value.trim();
  const cid = campaignStore.currentCampaignId;
  if (!value || !cid) return;
  if (props.playlist) {
    await playlistStore.renamePlaylist(props.playlist.id, value);
  } else {
    const created = await playlistStore.createPlaylist(cid, value);
    if (created) emit('created', created);
  }
  open.value = false;
}
</script>

<style scoped lang="scss">
@use './playlist-dialog';
</style>
