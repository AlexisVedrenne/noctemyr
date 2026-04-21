<template>
  <div>
    <!-- Header -->
    <q-card-section>
      <div class="row items-center q-gutter-sm">
        <div class="col text-subtitle2 text-grey-3">Journal de campagne</div>
        <q-btn dense no-caps color="primary" icon="add" @click="openCreate">
          <q-tooltip>Nouvelle entrée</q-tooltip>
        </q-btn>
      </div>
    </q-card-section>

    <q-separator />

    <!-- Liste -->
    <q-card-section class="no-padding">
      <q-list separator>
        <q-item
          v-for="entry in journalStore.getEntries"
          :key="entry.id"
          clickable
          v-ripple
          @click="openEdit(entry)"
        >
          <q-item-section>
            <q-item-label class="text-body2">{{ entry.title }}</q-item-label>
            <q-item-label caption class="text-grey-5">
              {{ formatDate(entry.sessionDate ?? entry.createdAt) }}
              <span v-if="entry.author?.pseudo"> · {{ entry.author.pseudo }}</span>
            </q-item-label>
          </q-item-section>

          <q-item-section side>
            <q-btn
              flat round dense size="xs" icon="delete" color="negative"
              @click.stop="onDelete(entry)"
            />
          </q-item-section>
        </q-item>

        <q-item v-if="journalStore.getEntries.length === 0">
          <q-item-section class="text-caption text-grey-6 text-center q-py-md">
            Aucune entrée. Créez-en une.
          </q-item-section>
        </q-item>
      </q-list>
    </q-card-section>

    <!-- Dialog création / édition -->
    <q-dialog v-model="dialogOpen" persistent>
      <q-card style="min-width: 480px; max-width: 640px; width: 100%">
        <q-card-section class="row items-center">
          <div class="text-h6">{{ editing ? 'Modifier l\'entrée' : 'Nouvelle entrée' }}</div>
          <q-space />
          <q-btn flat round dense icon="close" v-close-popup />
        </q-card-section>

        <q-separator />

        <q-card-section class="q-gutter-sm">
          <q-input
            v-model="form.title"
            label="Titre *"
            dense
            outlined
            autofocus
          />
          <q-input
            v-model="form.sessionDate"
            label="Date de session"
            dense
            outlined
            type="date"
          />
          <q-input
            v-model="form.content"
            label="Contenu (markdown)"
            dense
            outlined
            type="textarea"
            rows="10"
            class="journal-textarea"
          />
        </q-card-section>

        <q-card-actions align="right">
          <q-btn flat label="Annuler" v-close-popup />
          <q-btn
            color="primary"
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
import { ref, onMounted } from 'vue';
import { JournalStore } from 'src/stores/journal';
import { CampaignStore } from 'src/stores/campaign';
import type { JournalEntryDto } from 'src/interfaces/api/world/journalEntryDto';
import dialog from 'src/plugin/dialog';

const journalStore = JournalStore();
const campaignStore = CampaignStore();

onMounted(async () => {
  const campaignId = campaignStore.currentCampaignId;
  if (campaignId && journalStore.getEntries.length === 0) {
    await journalStore.fetchByCampaign(campaignId);
  }
});

const dialogOpen = ref(false);
const saving = ref(false);
const editing = ref<JournalEntryDto | null>(null);

const form = ref({ title: '', content: '', sessionDate: '' });

function openCreate() {
  editing.value = null;
  form.value = { title: '', content: '', sessionDate: '' };
  dialogOpen.value = true;
}

function openEdit(entry: JournalEntryDto) {
  editing.value = entry;
  form.value = {
    title: entry.title,
    content: entry.content,
    sessionDate: entry.sessionDate ? entry.sessionDate.substring(0, 10) : '',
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
      });
    } else {
      const campaignId = campaignStore.currentCampaignId;
      if (!campaignId) return;
      await journalStore.createEntry({
        title: form.value.title,
        content: form.value.content,
        sessionDate,
        campaignId,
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
    `Supprimer l'entrée '${entry.title}' ?`,
    'Confirmer et supprimer',
    async () => {
      await journalStore.deleteEntry(entry.id);
    },
    `Suppression de ${entry.title}...`,
  );
}

function formatDate(iso: string) {
  try {
    return new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch {
    return iso;
  }
}
</script>

