<template>
  <section class="timeline-section" :aria-label="t('timeline.section.title')">
    <div v-if="isOwner && events.length" class="bar">
      <q-btn unelevated no-caps color="primary" icon="mdi-plus" class="seuil-gleam add" :label="t('timeline.section.addBtn')" @click="openCreate" />
    </div>

    <div v-if="loading" class="tl-state" role="status">
      <q-spinner-dots color="primary" size="2.5rem" />
    </div>

    <div v-else-if="!events.length" class="seuil-list-empty">
      <p>{{ t('timeline.section.emptyTitle') }}</p>
      <p v-if="isOwner" class="hint">{{ t('timeline.section.emptySubOwner') }}</p>
      <q-btn v-if="isOwner" unelevated no-caps color="primary" icon="mdi-plus" :label="t('timeline.section.firstEventBtn')" @click="openCreate" />
    </div>

    <!-- A golden thread down the middle, events on either side (on the left of it on small screens). -->
    <ol v-else class="thread">
      <li
        v-for="(event, index) in events"
        :key="event.id"
        class="event"
        :class="[index % 2 ? 'event--right' : 'event--left', { 'event--private': !event.isPublic }]"
      >
        <span class="knot" aria-hidden="true" />
        <span class="date">{{ event.fictiveDate || '—' }}</span>
        <article class="card">
          <div class="card-head">
            <h3>{{ event.title }}</h3>
            <q-icon v-if="!event.isPublic" name="mdi-lock-outline" size="16px" class="lock" :aria-label="t('timeline.section.privateLabel')">
              <q-tooltip>{{ t('timeline.section.privateLabel') }}</q-tooltip>
            </q-icon>
            <div v-if="isOwner" class="tools">
              <q-btn flat round dense icon="mdi-arrow-up" :disable="index === 0" :aria-label="t('timeline.section.moveEarlierOf', { title: event.title })" @click="moveEvent(index, -1)">
                <q-tooltip>{{ t('timeline.section.moveEarlier') }}</q-tooltip>
              </q-btn>
              <q-btn flat round dense icon="mdi-arrow-down" :disable="index === events.length - 1" :aria-label="t('timeline.section.moveLaterOf', { title: event.title })" @click="moveEvent(index, 1)">
                <q-tooltip>{{ t('timeline.section.moveLater') }}</q-tooltip>
              </q-btn>
              <!-- Shows the current state; the tooltip says what a click does -->
              <q-btn flat round dense
                :icon="event.isPublic ? 'mdi-eye-outline' : 'mdi-eye-off-outline'"
                :aria-label="event.isPublic ? t('timeline.section.statePublic') : t('timeline.section.statePrivate')"
                @click="onTogglePublic(event)">
                <q-tooltip>{{ event.isPublic ? t('timeline.section.statePublic') : t('timeline.section.statePrivate') }}</q-tooltip>
              </q-btn>
              <q-btn flat round dense icon="mdi-pencil-outline" :aria-label="t('timeline.section.editOf', { title: event.title })" @click="openEdit(event)">
                <q-tooltip>{{ t('common.tooltipEdit') }}</q-tooltip>
              </q-btn>
              <q-btn flat round dense icon="mdi-delete-outline" class="tool-delete" :aria-label="t('timeline.section.deleteOf', { title: event.title })" @click="onDelete(event)">
                <q-tooltip>{{ t('common.tooltipDelete') }}</q-tooltip>
              </q-btn>
            </div>
          </div>
          <!-- eslint-disable-next-line vue/no-v-html -- sanitized -->
          <div v-if="hasText(event.description)" class="text" v-html="sanitize(event.description ?? '')" />
        </article>
      </li>
    </ol>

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
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import { TimelineStore } from 'src/stores/timeline';
import type { TimelineEventDto } from 'src/interfaces/api/world/timelineEventDto';
import TimelineEventEditor from './TimelineEventEditor.vue';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import { useSanitize } from 'src/composables/ui/useSanitize';

const props = withDefaults(defineProps<{
  worldId: string;
  isOwner: boolean;
  /** The page already loaded the events. */
  preloaded?: boolean;
}>(), { preloaded: false });

const { t } = useI18n();
const $q = useQuasar();
const { sanitize } = useSanitize();
const timelineStore = TimelineStore();
const dialogOpen = ref(false);
const editingEvent = ref<TimelineEventDto | null>(null);
const loading = computed(() => !props.preloaded && timelineStore.loading);

onMounted(async () => {
  if (!props.preloaded) await timelineStore.fetchByWorld(props.worldId);
});

const events = computed(() => [...timelineStore.events].sort((a, b) => a.sortOrder - b.sortOrder));
const hasText = (html: string | null | undefined) => !!(html ?? '').replace(/<[^>]+>/g, '').trim();

function openCreate() {
  editingEvent.value = null;
  dialogOpen.value = true;
}

function openEdit(event: TimelineEventDto) {
  editingEvent.value = event;
  dialogOpen.value = true;
}

async function onSave(payload: { fictiveDate: string; sortOrder: number; title: string; description: string; isPublic: boolean }) {
  // Nothing returned = the save failed (the store said why): the editor stays open.
  const saved = editingEvent.value
    ? await timelineStore.updateEvent(props.worldId, editingEvent.value.id, payload)
    : await timelineStore.createEvent(props.worldId, { ...payload, sortOrder: events.value.length });
  if (saved) dialogOpen.value = false;
}

/** Moves an event one step earlier / later: orders are rewritten 0..n-1 (no number to remember). */
async function moveEvent(index: number, delta: -1 | 1) {
  const list = [...events.value];
  const target = index + delta;
  if (target < 0 || target >= list.length) return;
  [list[index], list[target]] = [list[target]!, list[index]!];
  for (const [order, event] of list.entries()) {
    if (event.sortOrder === order) continue;
    await timelineStore.updateEvent(props.worldId, event.id, {
      fictiveDate: event.fictiveDate,
      sortOrder: order,
      title: event.title,
      description: event.description,
      isPublic: event.isPublic,
    });
  }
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
  $q.dialog({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('timeline.section.deleteTitle'),
      message: t('timeline.section.deleteMsg', { title: event.title }),
      confirmLabel: t('common.tooltipDelete'),
    },
  }).onOk(() => { void timelineStore.deleteEvent(props.worldId, event.id); });
}
</script>

<style scoped>
.bar { display: flex; justify-content: flex-end; margin-bottom: 24px; }
.add { min-height: 44px; }
.tl-state { display: flex; justify-content: center; padding: 64px 0; }

/* --- The thread: one column each side of a centred gold line --- */
.thread {
  --gap: 56px;
  position: relative; list-style: none; margin: 0 auto; padding: 8px 0 24px; max-width: 1080px;
  display: flex; flex-direction: column; gap: 24px;
}
.thread::before {
  content: ''; position: absolute; top: 0; bottom: 0; left: 50%; width: 2px; transform: translateX(-1px);
  background: linear-gradient(180deg, transparent 0, var(--gold-line) 32px, var(--gold-line) calc(100% - 32px), transparent 100%);
}
.event { position: relative; display: grid; grid-template-columns: 1fr 1fr; column-gap: var(--gap); }
.knot {
  position: absolute; left: 50%; top: 28px; width: 14px; height: 14px; transform: translate(-50%, -50%) rotate(45deg);
  background: var(--night-0); border: 2px solid var(--gold); box-shadow: 0 0 12px rgba(253, 200, 0, 0.35);
}
.event--private .knot { border-color: var(--ink-muted); box-shadow: none; }
/* The date: a gold cartouche (bevelled ends, like the text buttons) on the thread side. */
.date {
  align-self: start; margin-top: 12px;
  position: relative; display: inline-flex; align-items: center; min-height: 32px; padding: 0 20px;
  font-family: var(--font-display); font-size: 1rem; color: #111827; background: var(--gold);
  clip-path: polygon(10px 0, calc(100% - 10px) 0, 100% 50%, calc(100% - 10px) 100%, 10px 100%, 0 50%);
  white-space: nowrap; max-width: 100%; overflow: hidden; text-overflow: ellipsis;
}
.event--private .date { background: #C3CCE0; }
.event--left .card { grid-column: 1; grid-row: 1; }
.event--left .date { grid-column: 2; grid-row: 1; justify-self: start; }
.event--right .card { grid-column: 2; grid-row: 1; }
.event--right .date { grid-column: 1; grid-row: 1; justify-self: end; }

.card {
  position: relative; padding: 20px 24px; border-radius: 8px;
  background: var(--night-1); border: 1px solid var(--line-soft);
  transition: border-color 0.2s;
}
.card:hover { border-color: var(--line); }
.card:focus-within { border-color: var(--gold); }
.event--private .card { border-style: dashed; }
.card-head { display: flex; align-items: flex-start; flex-wrap: wrap; gap: 8px; }
.card h3 { margin: 0; flex: 1 1 12rem; font-size: 1.4rem; line-height: 1.2; color: var(--ink); overflow-wrap: anywhere; }
.lock { color: var(--ink-muted); margin-top: 6px; }
.text { margin-top: 8px; color: #C9D3E8; line-height: 1.6; }
.text :deep(p) { margin: 0 0 8px; }
.text :deep(p:last-child) { margin-bottom: 0; }
.tools { display: flex; gap: 0; margin: -6px -12px -6px auto; opacity: 0; transition: opacity 0.2s; }
.card:hover .tools, .card:focus-within .tools { opacity: 1; }
@media (hover: none) { .tools { opacity: 1; } }
.tools .q-btn { color: var(--ink-muted) !important; }
.tools .q-btn:hover { color: var(--gold) !important; }
.tools .tool-delete:hover { color: #F87171 !important; }

/* Small screens: the thread on the left, dates above their card. */
@media (max-width: 900px) {
  .thread::before { left: 7px; }
  .event { grid-template-columns: 1fr; padding-left: 32px; row-gap: 8px; }
  .knot { left: 8px; top: 28px; }
  .event--left .date, .event--right .date { grid-column: 1; grid-row: 1; justify-self: start; }
  .event--left .card, .event--right .card { grid-column: 1; grid-row: 2; }
}
</style>
