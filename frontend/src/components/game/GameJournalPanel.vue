<template>
  <div class="journal-panel">
    <!-- Header -->
    <div class="panel-header">
      <q-icon name="mdi-book-open-variant" color="primary" size="18px" />
      <div class="panel-title">{{ $t('game.panel.journal') }}</div>
      <q-btn
        v-if="isMJ"
        dense flat round size="sm"
        icon="mdi-plus" color="primary"
        :aria-label="$t('game.journalPanel.newEntry')"
        :loading="journalStore.loading"
        @click="openCreate"
      >
        <q-tooltip>{{ $t('game.journalPanel.newEntry') }}</q-tooltip>
      </q-btn>
    </div>

    <!-- Empty state -->
    <div
      v-if="groups.length === 0 && !journalStore.loading"
      class="empty-state"
    >
      <q-icon name="mdi-book-open-page-variant" size="44px" class="empty-icon" />
      <div class="empty-text">{{ $t('game.journalPanel.emptyText') }}</div>
      <q-btn
        v-if="isMJ"
        no-caps unelevated
        icon="mdi-plus" :label="$t('game.journalPanel.createFirstBtn')"
        class="btn-create-first"
        @click="openCreate"
      />
    </div>

    <!-- Grouped entries -->
    <div v-else class="journal-body">
      <div v-for="group in groups" :key="group.key">
        <div class="group-label">{{ group.label }}</div>

        <div
          v-for="entry in group.entries"
          :key="entry.id"
          class="entry-card"
          :class="{ 'entry-card--expanded': expandedIds.has(entry.id) }"
        >
          <!-- Header row -->
          <div
            class="entry-row"
            role="button"
            tabindex="0"
            :aria-expanded="expandedIds.has(entry.id)"
            @click="toggleExpand(entry.id)"
            @keydown.enter.self.prevent="toggleExpand(entry.id)"
            @keydown.space.self.prevent="toggleExpand(entry.id)"
          >
            <q-icon
              :name="entry.isPublic ? 'mdi-eye' : 'mdi-lock'"
              :color="entry.isPublic ? 'amber-4' : 'blue-grey-6'"
              size="13px"
              class="flex-shrink-0"
            />

            <div class="entry-meta col">
              <div class="entry-title" :class="{ 'text-italic': !entry.isPublic }">
                {{ entry.title }}
              </div>
              <div class="entry-sub">
                {{ entry.author?.pseudo ?? $t('world.memberList.roleMj') }}
                <span v-if="entry.sessionDate"> · {{ formatSessionDate(entry.sessionDate, locale) }}</span>
              </div>
            </div>

            <div v-if="isMJ" class="entry-actions" @click.stop>
              <q-btn
                flat round dense size="xs"
                :icon="entry.isPublic ? 'mdi-eye-off' : 'mdi-eye'"
                :color="entry.isPublic ? 'amber-4' : 'blue-grey-5'"
                :aria-label="entry.isPublic ? $t('game.journalPanel.makePrivateName', { title: entry.title }) : $t('game.journalPanel.publishName', { title: entry.title })"
                @click="onTogglePublic(entry)"
              >
                <q-tooltip>{{ entry.isPublic ? $t('game.journalPanel.tooltipMakePrivate') : $t('game.journalPanel.tooltipPublish') }}</q-tooltip>
              </q-btn>
              <q-btn flat round dense size="xs" icon="mdi-pencil-outline" color="blue-grey-4" :aria-label="$t('game.journalPanel.editName', { title: entry.title })" @click="openEdit(entry)">
                <q-tooltip>{{ $t('common.tooltipEdit') }}</q-tooltip>
              </q-btn>
              <q-btn flat round dense size="xs" icon="mdi-delete-outline" color="red-4" :aria-label="$t('game.journalPanel.deleteName', { title: entry.title })" @click="onDelete(entry)">
                <q-tooltip>{{ $t('common.tooltipDelete') }}</q-tooltip>
              </q-btn>
            </div>

            <q-icon
              :name="expandedIds.has(entry.id) ? 'mdi-chevron-up' : 'mdi-chevron-down'"
              size="16px"
              class="chevron flex-shrink-0"
            />
          </div>

          <!-- Expanded content -->
          <transition name="entry-expand">
            <div
              v-if="expandedIds.has(entry.id)"
              class="entry-content"
              v-html="renderJournalContent(entry.content)"
            />
          </transition>
        </div>
      </div>
    </div>

    <JournalEntryDialog v-model="dialogOpen" :entry="editing" />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { JournalStore } from 'src/stores/journal';
import { CampaignStore } from 'src/stores/campaign';
import type { JournalEntryDto } from 'src/interfaces/api/world/journalEntryDto';
import { Dialog } from 'quasar';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import JournalEntryDialog from './journal/JournalEntryDialog.vue';
import { groupByMonth, formatSessionDate, renderJournalContent } from './journal/journalFormat';

/** Campaign journal grouped by month; the GM writes, publishes and deletes entries. */
const { isMJ } = defineProps<{ isMJ: boolean }>();

const { t, locale } = useI18n();
const $t = t;
const journalStore = JournalStore();
const campaignStore = CampaignStore();

onMounted(async () => {
  const campaignId = campaignStore.currentCampaignId;
  if (campaignId) await journalStore.fetchByCampaign(campaignId);
});

const groups = computed(() => groupByMonth(journalStore.getEntries, locale.value));

// Expand state
const expandedIds = ref<Set<string>>(new Set());

function toggleExpand(id: string) {
  const next = new Set(expandedIds.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  expandedIds.value = next;
}

// Toggle public inline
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

// Create / edit dialog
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
  Dialog.create({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('game.journalPanel.deleteTitle'),
      message: t('game.journalPanel.deleteMsg', { title: entry.title }),
      confirmLabel: t('game.journalPanel.deleteBtn'),
    },
  }).onOk(() => { void journalStore.deleteEntry(entry.id); });
}
</script>

<style scoped lang="scss">
/* ── Panel ───────────────────────────────────────────────── */
.journal-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: rgba(15, 14, 26, 0.85);
}
.panel-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 14px 10px;
  border-bottom: 1px solid rgba(99, 102, 241, 0.14);
  flex-shrink: 0;
}
.panel-title {
  flex: 1;
  font-size: 13px;
  font-weight: 600;
  color: #EEF2FF;
  letter-spacing: 0.01em;
}
.flex-shrink-0 { flex-shrink: 0; }

/* ── Empty state ────────────────────────────────────────── */
.empty-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 32px;
  gap: 10px;
}
.empty-icon { color: rgba(99, 102, 241, 0.30); }
.empty-text {
  font-size: 13px;
  color: rgba(165, 180, 252, 0.40);
}
.btn-create-first {
  background: rgba(99, 102, 241, 0.15) !important;
  color: #818CF8 !important;
  border: 1px solid rgba(99, 102, 241, 0.30) !important;
  border-radius: 8px !important;
  font-size: 12px !important;
  padding: 6px 14px !important;
  margin-top: 4px;
}

/* ── Journal body ───────────────────────────────────────── */
.journal-body {
  flex: 1;
  overflow-y: auto;
  padding: 8px 0;

  &::-webkit-scrollbar { width: 3px; }
  &::-webkit-scrollbar-track { background: transparent; }
  &::-webkit-scrollbar-thumb { background: rgba(99, 102, 241, 0.25); border-radius: 2px; }
}
.group-label {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: capitalize;
  color: rgba(251, 191, 36, 0.70);
  border-left: 2px solid rgba(251, 191, 36, 0.35);
  padding: 5px 12px 4px 10px;
  margin: 6px 0 2px;
}
.entry-card {
  border-bottom: 1px solid rgba(99, 102, 241, 0.06);
  transition: background 120ms ease;

  &:hover { background: rgba(99, 102, 241, 0.04); }

  &--expanded {
    background: rgba(99, 102, 241, 0.06);
    border-left: 2px solid rgba(99, 102, 241, 0.35);
  }
}
.entry-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  cursor: pointer;
  user-select: none;
}
.entry-meta { min-width: 0; }
.entry-title {
  font-size: 12px;
  font-weight: 600;
  color: #EEF2FF;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  &.text-italic { color: rgba(165, 180, 252, 0.55); }
}
.entry-sub {
  font-size: 10px;
  color: rgba(165, 180, 252, 0.40);
  margin-top: 1px;
}
.entry-actions {
  display: flex;
  gap: 0;
  flex-shrink: 0;
  opacity: 0;
  transition: opacity 150ms ease;

  .entry-card:hover & { opacity: 1; }
}
.chevron { color: rgba(165, 180, 252, 0.30); }
.entry-content {
  padding: 8px 14px 12px 28px;
  font-size: 12px;
  line-height: 1.65;
  color: rgba(165, 180, 252, 0.70);
  border-top: 1px solid rgba(99, 102, 241, 0.08);

  :deep(p) { margin: 0 0 6px 0; }
  :deep(p:last-child) { margin-bottom: 0; }

  :deep(h1), :deep(h2), :deep(h3) {
    color: rgba(251, 191, 36, 0.80);
    font-weight: 600;
    margin: 0.5em 0 0.25em;
  }
  :deep(h1) { font-size: 0.95rem; }
  :deep(h2) { font-size: 0.87rem; }
  :deep(h3) { font-size: 0.80rem; }

  :deep(strong) { color: #EEF2FF; font-weight: 600; }
  :deep(em) { color: #C4B5FD; font-style: italic; }

  :deep(code) {
    background: rgba(99, 102, 241, 0.12);
    border: 1px solid rgba(99, 102, 241, 0.20);
    padding: 1px 5px;
    border-radius: 4px;
    font-family: 'JetBrains Mono', monospace;
    font-size: 0.78rem;
    color: #818CF8;
  }

  :deep(blockquote) {
    border-left: 3px solid rgba(251, 191, 36, 0.35);
    padding-left: 12px;
    color: rgba(165, 180, 252, 0.45);
    margin: 6px 0;
    font-style: italic;
  }

  :deep(hr) {
    border: none;
    border-top: 1px solid rgba(99, 102, 241, 0.15);
    margin: 8px 0;
  }

  :deep(ul), :deep(ol) { padding-left: 1.2rem; margin: 4px 0; }
  :deep(li) { margin: 2px 0; }
}
.entry-expand-enter-active { transition: opacity 150ms ease; }
.entry-expand-leave-active { transition: opacity 100ms ease; }
.entry-expand-enter-from, .entry-expand-leave-to { opacity: 0; }
</style>
