<template>
  <div ref="rootRef" class="jp">
    <Transition name="sg-swap" mode="out-in" @after-enter="onAfterEnter">
      <JournalList
        v-if="!reading"
        key="list"
        v-model:search="search"
        v-model:filter="filter"
        :isMJ="isMJ"
        :entries="entries"
        :filtered="filtered"
        :groups="groups"
        @create="openCreate"
        @open="openEntry"
        @edit="openEdit"
        @delete="onDelete"
        @togglePublic="onTogglePublic"
      />
      <JournalPage
        v-else
        :key="'page-' + reading.id"
        :entry="reading"
        :prevEntry="prevEntry"
        :nextEntry="nextEntry"
        :position="position"
        :isMJ="isMJ"
        @back="closeEntry"
        @open="openEntry"
        @edit="openEdit(reading)"
        @delete="onDelete(reading)"
        @togglePublic="onTogglePublic(reading)"
      />
    </Transition>

    <JournalEntryDialog v-model="dialogOpen" :entry="editing" />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import { JournalStore } from 'src/stores/journal';
import type { JournalEntryDto } from 'src/interfaces/api/world/journalEntryDto';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import JournalEntryDialog from './JournalEntryDialog.vue';
import JournalList from './JournalList.vue';
import JournalPage from './JournalPage.vue';
import { useJournalList } from './useJournalList';
import { useJournalReading } from './useJournalReading';

/**
 * Campaign journal: list grouped by month (search; GM: public / private filter), an entry opens
 * as a page in the panel. The GM writes, publishes and deletes; players read the public entries,
 * the ones they have not read yet are marked "New" (remembered on this device).
 * Entries are loaded with the game (`game.init`) and kept live by `useRealtimeJournal`.
 */
const { isMJ } = defineProps<{ isMJ: boolean }>();

const { t } = useI18n();
const $q = useQuasar();
const journalStore = JournalStore();
const { filter, search, entries, filtered, groups, ordered } = useJournalList(() => isMJ);
const { rootRef, reading, prevEntry, nextEntry, position, openEntry, closeEntry, onAfterEnter } = useJournalReading(() => isMJ, entries, ordered);

async function onTogglePublic(entry: JournalEntryDto) {
  try {
    await journalStore.updateEntry({
      id: entry.id,
      title: entry.title,
      content: entry.content,
      sessionDate: entry.sessionDate ?? null,
      isPublic: !entry.isPublic,
    });
  } catch (e: unknown) {
    notify.errorNotify(apiErrorMessage(e));
  }
}

const dialogOpen = ref(false);
const editing = ref<JournalEntryDto | null>(null);
function openCreate() {
  editing.value = null;
  dialogOpen.value = true;
}
function openEdit(entry: JournalEntryDto) {
  editing.value = entry;
  dialogOpen.value = true;
}

function onDelete(entry: JournalEntryDto) {
  $q.dialog({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('game.journalPanel.deleteTitle'),
      message: t('game.journalPanel.deleteMsg', { title: entry.title }),
      confirmLabel: t('game.journalPanel.deleteBtn'),
    },
  }).onOk(() => { void journalStore.deleteEntry(entry.id); });
}
</script>

<style scoped>
.jp {
  height: 100%;
  overflow: hidden;
  font-family: var(--font-mono);
  font-size: 0.8125rem;
  color: var(--ink);
}
</style>
