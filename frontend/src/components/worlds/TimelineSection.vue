<template>
  <section class="timeline-section">
    <!-- Header -->
    <div class="section-header">
      <div>
        <h3 class="section-title">Chronologie</h3>
        <p class="section-sub">{{ timelineStore.events.length }} événement{{ timelineStore.events.length > 1 ? 's' : '' }}</p>
      </div>
      <q-btn
        v-if="isOwner"
        no-caps unelevated
        icon="add" label="Ajouter un événement"
        class="btn-add"
        @click="openCreate"
      />
    </div>

    <!-- Loading -->
    <div v-if="timelineStore.loading" class="empty-state column items-center">
      <q-spinner-grid color="accent" size="2.5rem" />
    </div>

    <!-- Empty -->
    <div v-else-if="timelineStore.events.length === 0" class="empty-state column items-center q-gutter-md">
      <div class="empty-icon-wrap">
        <q-icon name="timeline" size="3rem" color="grey-8" />
      </div>
      <div class="empty-text">
        <div class="empty-title">Aucun événement</div>
        <div class="empty-sub" v-if="isOwner">Retracez les grands moments de votre univers.</div>
      </div>
      <q-btn v-if="isOwner" no-caps unelevated icon="edit" label="Premier événement" class="btn-add" @click="openCreate" />
    </div>

    <!-- Timeline -->
    <div v-else class="timeline-wrap">
      <div class="timeline-line" />

      <div
        v-for="event in timelineStore.events"
        :key="event.id"
        class="tl-row"
      >
        <!-- Dot -->
        <div class="tl-dot" :class="{ 'tl-dot--private': !event.isPublic && isOwner }">
          <q-icon v-if="!event.isPublic && isOwner" name="lock" size="10px" />
        </div>

        <!-- Accordion -->
        <q-expansion-item
          class="tl-expansion"
          :disable="!event.description"
          expand-icon-class="tl-chevron"
          header-class="tl-header"
        >
          <template #header>
            <div class="tl-header-inner">
              <div class="tl-header-top">
                <span class="tl-date">{{ event.fictiveDate }}</span>
                <div v-if="isOwner" class="tl-actions" @click.stop>
                  <q-btn flat round dense size="xs"
                    :icon="event.isPublic ? 'visibility_off' : 'visibility'"
                    :color="event.isPublic ? 'amber-5' : 'grey-6'"
                    @click="onTogglePublic(event)">
                    <q-tooltip>{{ event.isPublic ? 'Rendre privé' : 'Publier' }}</q-tooltip>
                  </q-btn>
                  <q-btn flat round dense size="xs" icon="edit" color="grey-5" @click="openEdit(event)">
                    <q-tooltip>Modifier</q-tooltip>
                  </q-btn>
                  <q-btn flat round dense size="xs" icon="delete" color="negative" @click="onDelete(event)">
                    <q-tooltip>Supprimer</q-tooltip>
                  </q-btn>
                </div>
              </div>
              <div class="tl-title">{{ event.title }}</div>
            </div>
          </template>

          <div class="tl-description" v-html="event.description" />
        </q-expansion-item>
      </div>

      <!-- Ajouter -->
      <div v-if="isOwner" class="tl-row tl-row--add" @click="openCreate">
        <div class="tl-dot tl-dot--add">
          <q-icon name="add" size="14px" />
        </div>
        <div class="tl-add-label">Ajouter un événement</div>
      </div>
    </div>

    <!-- Dialog -->
    <TimelineEventEditor
      v-if="dialogOpen"
      :initial="editingEvent"
      :next-order="timelineStore.events.length"
      @save="onSave"
      @cancel="dialogOpen = false"
    />
  </section>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { TimelineStore } from 'src/stores/timeline';
import type { TimelineEventDto } from 'src/interfaces/api/world/timelineEventDto';
import TimelineEventEditor from './TimelineEventEditor.vue';
import dialog from 'src/plugin/dialog';

const props = defineProps<{
  worldId: string;
  isOwner: boolean;
}>();

const timelineStore = TimelineStore();
const dialogOpen = ref(false);
const editingEvent = ref<TimelineEventDto | null>(null);

onMounted(async () => {
  await timelineStore.fetchByWorld(props.worldId);
});

function openCreate() {
  editingEvent.value = null;
  dialogOpen.value = true;
}

function openEdit(event: TimelineEventDto) {
  editingEvent.value = event;
  dialogOpen.value = true;
}

async function onSave(payload: { fictiveDate: string; sortOrder: number; title: string; description: string; isPublic: boolean }) {
  if (editingEvent.value) {
    await timelineStore.updateEvent(props.worldId, editingEvent.value.id, payload);
  } else {
    await timelineStore.createEvent(props.worldId, payload);
  }
  dialogOpen.value = false;
}

async function onTogglePublic(event: TimelineEventDto) {
  await timelineStore.updateEvent(props.worldId, event.id, {
    fictiveDate: event.fictiveDate,
    sortOrder: event.sortOrder,
    title: event.title,
    description: event.description,
    isPublic: !event.isPublic,
  });
}

function onDelete(event: TimelineEventDto) {
  dialog.showDialog(
    'Supprimer l\'événement',
    `Supprimer "${event.title}" ? Cette action est irréversible.`,
    'Supprimer',
    async () => { await timelineStore.deleteEvent(props.worldId, event.id); },
    `Suppression de "${event.title}"...`,
  );
}
</script>

<style scoped lang="scss">
.timeline-section {
  color: #f0e8d8;
}

.section-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin-bottom: 40px;
}

.section-title {
  font-family: 'Gloock', serif;
  font-size: 1.5rem;
  font-weight: 400;
  color: #f0e8d8;
  margin: 0 0 2px;
}

.section-sub {
  font-size: 0.78rem;
  color: #6b5740;
  margin: 0;
}

.btn-add {
  background: rgba(229, 91, 19, 0.12);
  border: 1px solid rgba(229, 91, 19, 0.3);
  color: #e55b13;
  font-size: 0.82rem;
  padding: 7px 16px;
  border-radius: 6px;
  transition: background 150ms, border-color 150ms;

  &:hover {
    background: rgba(229, 91, 19, 0.2);
    border-color: rgba(229, 91, 19, 0.5);
  }
}

// ---- Empty ----
.empty-state {
  padding: 80px 0;
  text-align: center;
}

.empty-icon-wrap {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: rgba(26, 18, 9, 0.8);
  border: 1px solid rgba(229, 91, 19, 0.12);
  display: flex;
  align-items: center;
  justify-content: center;
}

.empty-title {
  font-family: 'Gloock', serif;
  font-size: 1.1rem;
  color: #a08060;
}

.empty-sub {
  font-size: 0.82rem;
  color: #6b5740;
  margin-top: 4px;
}

// ---- Timeline ----
.timeline-wrap {
  position: relative;
  padding-left: 40px;
}

.timeline-line {
  position: absolute;
  left: 6px;
  top: 8px;
  bottom: 0;
  width: 2px;
  background: linear-gradient(
    to bottom,
    rgba(229, 91, 19, 0.5) 0%,
    rgba(229, 91, 19, 0.15) 70%,
    transparent 100%
  );
}

// ---- Row ----
.tl-row {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 20px;
  margin-bottom: 28px;

  &--add {
    cursor: pointer;
    align-items: center;
    opacity: 0.5;
    transition: opacity 150ms ease;

    &:hover { opacity: 1; }
  }
}

// ---- Dot ----
.tl-dot {
  position: absolute;
  left: -37px;
  top: 14px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #e55b13;
  border: 2px solid #0a0704;
  box-shadow: 0 0 0 3px rgba(229, 91, 19, 0.2), 0 0 12px rgba(229, 91, 19, 0.35);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  z-index: 1;
  transition: box-shadow 150ms ease;

  &--private {
    background: #3a2e20;
    box-shadow: 0 0 0 3px rgba(100, 80, 50, 0.15);
    color: #6b5740;
  }

  &--add {
    background: transparent;
    border: 2px dashed rgba(229, 91, 19, 0.4);
    box-shadow: none;
    color: #e55b13;
  }
}

.tl-row:hover .tl-dot:not(.tl-dot--private):not(.tl-dot--add) {
  box-shadow: 0 0 0 4px rgba(229, 91, 19, 0.25), 0 0 20px rgba(229, 91, 19, 0.5);
}

// ---- Accordion ----
.tl-expansion {
  flex: 1;
  background: rgba(22, 14, 7, 0.8);
  border: 1px solid rgba(229, 91, 19, 0.1);
  border-radius: 10px;
  overflow: hidden;
  transition: border-color 200ms ease, box-shadow 200ms ease;

  &:hover {
    border-color: rgba(229, 91, 19, 0.28);
    box-shadow: 0 4px 24px rgba(229, 91, 19, 0.07);
  }

  :deep(.q-expansion-item__container) {
    background: transparent;
  }

  :deep(.q-item) {
    padding: 14px 16px;
    min-height: unset;
    background: transparent;

    &:hover { background: transparent; }
  }

  :deep(.q-item__section--side) {
    color: rgba(229, 91, 19, 0.4);
    padding-right: 4px;
  }

  :deep(.q-expansion-item__content) {
    background: transparent;
  }
}

.tl-header-inner {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.tl-header-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.tl-date {
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #c9a227;
  background: rgba(201, 162, 39, 0.08);
  border: 1px solid rgba(201, 162, 39, 0.2);
  border-radius: 4px;
  padding: 2px 8px;
  white-space: nowrap;
}

.tl-actions {
  display: flex;
  opacity: 0;
  transition: opacity 150ms ease;

  .tl-expansion:hover & { opacity: 1; }
}

.tl-title {
  font-family: 'Gloock', serif;
  font-size: 1.05rem;
  font-weight: 400;
  color: #f0e8d8;
  line-height: 1.35;
}

// ---- Description ----
.tl-description {
  padding: 14px 16px 16px;
  border-top: 1px solid rgba(229, 91, 19, 0.08);
  font-size: 0.88rem;
  line-height: 1.75;
  color: #c0a888;

  :deep(p) { margin: 0 0 0.7em 0; }
  :deep(p:last-child) { margin-bottom: 0; }
  :deep(strong) { color: #f0e4d2; font-weight: 600; }
  :deep(em) { color: #d18a47; font-style: italic; }
  :deep(h1), :deep(h2), :deep(h3) {
    font-family: 'Gloock', serif;
    font-weight: 400;
    color: #e8d8c0;
    margin: 1em 0 0.3em;
  }
  :deep(blockquote) {
    border-left: 3px solid rgba(201, 162, 39, 0.35);
    padding-left: 14px;
    color: #9a8060;
    margin: 0.7em 0;
    font-style: italic;
  }
  :deep(ul), :deep(ol) { padding-left: 1.5rem; margin: 0.5em 0; }
  :deep(li) { margin: 0.2em 0; }
  :deep(hr) {
    border: none;
    height: 1px;
    background: linear-gradient(to right, transparent, rgba(229, 91, 19, 0.15), transparent);
    margin: 1.2em 0;
  }
}

// ---- Add label ----
.tl-add-label {
  font-size: 0.8rem;
  font-weight: 600;
  color: #e55b13;
  padding: 12px 0;
}

</style>
