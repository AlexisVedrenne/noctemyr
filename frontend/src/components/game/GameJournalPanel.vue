<template>
  <div class="journal-panel">
    <!-- Header -->
    <q-card-section class="q-pb-xs">
      <div class="row items-center q-gutter-sm">
        <div class="col text-subtitle2 text-grey-3">Journal de campagne</div>
        <q-btn v-if="isMJ" dense no-caps color="amber-8" icon="add" size="sm" @click="openCreate">
          <q-tooltip>Nouvelle entrée</q-tooltip>
        </q-btn>
      </div>
    </q-card-section>

    <q-separator dark />

    <!-- Liste groupée par sessionDate -->
    <q-scroll-area style="height: calc(100% - 56px)">
      <div v-if="groups.length === 0" class="text-caption text-grey-6 text-center q-pa-lg">
        Aucune entrée de journal.
      </div>

      <div v-for="group in groups" :key="group.label" class="q-mb-sm">
        <div class="group-label text-caption text-amber-8 q-px-md q-pt-sm q-pb-xs">
          {{ group.label }}
        </div>

        <q-expansion-item
          v-for="entry in group.entries"
          :key="entry.id"
          dense
          dark
          expand-separator
          :header-class="['text-grey-3', entry.isPublic ? '' : 'text-italic']"
        >
          <template #header>
            <q-item-section avatar>
              <q-icon
                :name="entry.isPublic ? 'book' : 'lock'"
                :color="entry.isPublic ? 'amber-7' : 'grey-6'"
                size="xs"
              />
            </q-item-section>
            <q-item-section>
              <q-item-label class="text-body2">{{ entry.title }}</q-item-label>
              <q-item-label caption class="text-grey-6">
                {{ entry.author?.pseudo ?? 'MJ' }}
                <span v-if="!entry.isPublic" class="text-grey-7"> · Privé</span>
              </q-item-label>
            </q-item-section>
            <q-item-section v-if="isMJ" side>
              <div class="row q-gutter-xs">
                <q-btn flat round dense size="xs" icon="edit" color="grey-5" @click.stop="openEdit(entry)" />
                <q-btn flat round dense size="xs" icon="delete" color="negative" @click.stop="onDelete(entry)" />
              </div>
            </q-item-section>
          </template>

          <div class="q-pa-md journal-content" v-html="renderMarkdown(entry.content)" />
        </q-expansion-item>
      </div>
    </q-scroll-area>

    <!-- Dialog création / édition -->
    <q-dialog v-model="dialogOpen" persistent>
      <q-card style="min-width: 520px; max-width: 700px; width: 100%" dark>
        <q-card-section class="row items-center bg-grey-10">
          <div class="text-h6">{{ editing ? 'Modifier l\'entrée' : 'Nouvelle entrée' }}</div>
          <q-space />
          <q-btn flat round dense icon="close" v-close-popup />
        </q-card-section>

        <q-separator dark />

        <q-card-section class="q-gutter-sm">
          <q-input
            v-model="form.title"
            label="Titre *"
            dense outlined dark autofocus
          />
          <q-input
            v-model="form.sessionDate"
            label="Date de session"
            dense outlined dark
            type="date"
          />
          <div class="row items-center q-gutter-sm q-mb-xs">
            <q-toggle
              v-model="form.isPublic"
              :color="form.isPublic ? 'amber-7' : 'grey-6'"
              :label="form.isPublic ? 'Visible par les joueurs' : 'Privé (MJ uniquement)'"
              dense
            />
          </div>
          <div class="row q-gutter-sm">
            <div class="col">
              <div class="text-caption text-grey-6 q-mb-xs">Contenu (markdown)</div>
              <q-input
                v-model="form.content"
                dense outlined dark
                type="textarea"
                :rows="12"
                class="journal-textarea"
              />
            </div>
            <div class="col" v-if="form.content">
              <div class="text-caption text-grey-6 q-mb-xs">Aperçu</div>
              <div
                class="journal-preview q-pa-sm rounded-borders"
                v-html="renderMarkdown(form.content)"
              />
            </div>
          </div>
        </q-card-section>

        <q-card-actions align="right" class="bg-grey-10">
          <q-btn flat label="Annuler" color="grey-4" v-close-popup />
          <q-btn
            color="amber-8"
            :label="editing ? 'Enregistrer' : 'Créer'"
            :loading="saving"
            @click="onSubmit"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { JournalStore } from 'src/stores/journal';
import { CampaignStore } from 'src/stores/campaign';
import type { JournalEntryDto } from 'src/interfaces/api/world/journalEntryDto';
import dialog from 'src/plugin/dialog';

const { isMJ } = defineProps<{ isMJ: boolean }>();

const journalStore = JournalStore();
const campaignStore = CampaignStore();

onMounted(async () => {
  const campaignId = campaignStore.currentCampaignId;
  if (campaignId) {
    await journalStore.fetchByCampaign(campaignId);
  }
});

// Group entries by sessionDate (or createdAt month if no sessionDate)
const groups = computed(() => {
  const entries = journalStore.getEntries;
  const map = new Map<string, { label: string; entries: JournalEntryDto[] }>();

  for (const entry of entries) {
    const date = entry.sessionDate ?? entry.createdAt;
    const d = new Date(date);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    if (!map.has(key)) map.set(key, { label, entries: [] });
    map.get(key)!.entries.push(entry);
  }

  return [...map.entries()]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([, v]) => v);
});

// Minimal markdown renderer (bold, italic, headings, lists, hr, code, newlines)
function renderMarkdown(md: string): string {
  if (!md) return '';
  const html = md
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/^#{3} (.+)$/gm, '<h3>$1</h3>')
    .replace(/^#{2} (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/^---$/gm, '<hr/>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>')
    .replace(/\n/g, '<br/>');
  return html;
}

// Dialog state
const dialogOpen = ref(false);
const saving = ref(false);
const editing = ref<JournalEntryDto | null>(null);
const form = ref({ title: '', content: '', sessionDate: '', isPublic: false });

function openCreate() {
  editing.value = null;
  form.value = { title: '', content: '', sessionDate: '', isPublic: false };
  dialogOpen.value = true;
}

function openEdit(entry: JournalEntryDto) {
  editing.value = entry;
  form.value = {
    title: entry.title,
    content: entry.content,
    sessionDate: entry.sessionDate ? entry.sessionDate.substring(0, 10) : '',
    isPublic: entry.isPublic,
  };
  dialogOpen.value = true;
}

async function onSubmit() {
  if (!form.value.title.trim()) return;
  saving.value = true;
  try {
    const sessionDate = form.value.sessionDate || null;
    if (editing.value) {
      await journalStore.updateEntry({
        id: editing.value.id,
        title: form.value.title,
        content: form.value.content,
        sessionDate,
        isPublic: form.value.isPublic,
      });
    } else {
      const campaignId = campaignStore.currentCampaignId;
      if (!campaignId) return;
      await journalStore.createEntry({
        title: form.value.title,
        content: form.value.content,
        sessionDate,
        campaignId,
        isPublic: form.value.isPublic,
      });
    }
    dialogOpen.value = false;
  } finally {
    saving.value = false;
  }
}

function onDelete(entry: JournalEntryDto) {
  dialog.showDialog(
    'Attention',
    `Supprimer l'entrée "${entry.title}" ?`,
    'Confirmer et supprimer',
    async () => { await journalStore.deleteEntry(entry.id); },
    `Suppression de ${entry.title}...`,
  );
}
</script>

<style scoped>
.journal-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
}
.group-label {
  font-weight: 600;
  text-transform: capitalize;
  border-left: 2px solid #f59e0b;
}
.journal-content {
  color: #d1d5db;
  font-size: 0.85rem;
  line-height: 1.6;
}
.journal-preview {
  background: #1a1a1a;
  color: #d1d5db;
  font-size: 0.85rem;
  line-height: 1.6;
  min-height: 200px;
  overflow-y: auto;
}
.journal-content :deep(h1),
.journal-content :deep(h2),
.journal-content :deep(h3),
.journal-preview :deep(h1),
.journal-preview :deep(h2),
.journal-preview :deep(h3) {
  color: #fbbf24;
  margin: 0.5rem 0 0.25rem;
}
.journal-content :deep(code),
.journal-preview :deep(code) {
  background: #2d2d2d;
  padding: 0 4px;
  border-radius: 3px;
  font-family: monospace;
}
.journal-content :deep(ul),
.journal-preview :deep(ul) {
  padding-left: 1.2rem;
}
</style>
