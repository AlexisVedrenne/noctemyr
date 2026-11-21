<template>
  <section class="timeline-section">
    <!-- Header -->
    <div class="section-header">
      <div>
        <h3 class="section-title">{{ $t('timeline.section.title') }}</h3>
        <p class="section-sub">{{ $t('timeline.section.eventCount', timelineStore.events.length) }}</p>
      </div>
      <q-btn
        v-if="isOwner"
        no-caps unelevated
        icon="add" :label="$t('timeline.section.addBtn')"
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
        <div class="empty-title">{{ $t('timeline.section.emptyTitle') }}</div>
        <div class="empty-sub" v-if="isOwner">{{ $t('timeline.section.emptySubOwner') }}</div>
      </div>
      <q-btn v-if="isOwner" no-caps unelevated icon="edit" :label="$t('timeline.section.firstEventBtn')" class="btn-add" @click="openCreate" />
    </div>

    <!-- Timeline -->
    <div v-else class="timeline-wrap">
      <div class="timeline-line" />

      <div
        v-for="(event, index) in orderedEvents"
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
                <div v-if="isOwner" class="tl-actions tl-actions--visible" @click.stop @keydown.stop>
                  <q-btn flat round dense size="sm" icon="mdi-arrow-up" color="grey-7" :disable="index === 0"
                    :aria-label="$t('timeline.section.moveEarlier')" @click="moveEvent(index, -1)">
                    <q-tooltip>{{ $t('timeline.section.moveEarlier') }}</q-tooltip>
                  </q-btn>
                  <q-btn flat round dense size="sm" icon="mdi-arrow-down" color="grey-7" :disable="index === orderedEvents.length - 1"
                    :aria-label="$t('timeline.section.moveLater')" @click="moveEvent(index, 1)">
                    <q-tooltip>{{ $t('timeline.section.moveLater') }}</q-tooltip>
                  </q-btn>
                  <!-- Shows the current state (same as the lore cards); the tooltip says what a click does -->
                  <q-btn flat round dense size="sm"
                    :icon="event.isPublic ? 'visibility' : 'lock'"
                    :color="event.isPublic ? 'amber-7' : 'grey-7'"
                    :aria-label="event.isPublic ? $t('timeline.section.statePublic') : $t('timeline.section.statePrivate')"
                    @click="onTogglePublic(event)">
                    <q-tooltip>{{ event.isPublic ? $t('timeline.section.statePublic') : $t('timeline.section.statePrivate') }}</q-tooltip>
                  </q-btn>
                  <q-btn flat round dense size="sm" icon="edit" color="grey-7" :aria-label="$t('common.tooltipEdit')" @click="openEdit(event)">
                    <q-tooltip>{{ $t('common.tooltipEdit') }}</q-tooltip>
                  </q-btn>
                  <q-btn flat round dense size="sm" icon="delete" color="negative" :aria-label="$t('common.tooltipDelete')" @click="onDelete(event)">
                    <q-tooltip>{{ $t('common.tooltipDelete') }}</q-tooltip>
                  </q-btn>
                </div>
              </div>
              <div class="tl-title">{{ event.title }}</div>
            </div>
          </template>

          <div class="tl-description" v-html="sanitize(event.description ?? '')" />
        </q-expansion-item>
      </div>

      <!-- Ajouter -->
      <div v-if="isOwner" class="tl-row tl-row--add" role="button" tabindex="0" @click="openCreate" @keydown.enter="openCreate">
        <div class="tl-dot tl-dot--add">
          <q-icon name="add" size="14px" />
        </div>
        <div class="tl-add-label">{{ $t('timeline.section.addBtn') }}</div>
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
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { TimelineStore } from 'src/stores/timeline';
import type { TimelineEventDto } from 'src/interfaces/api/world/timelineEventDto';
import TimelineEventEditor from './TimelineEventEditor.vue';
import dialog from 'src/plugin/dialog';
import { useSanitize } from 'src/composables/useSanitize';

const { t } = useI18n();
const { sanitize } = useSanitize();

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

const orderedEvents = computed(() => [...timelineStore.events].sort((a, b) => a.sortOrder - b.sortOrder));

async function onSave(payload: { fictiveDate: string; sortOrder: number; title: string; description: string; isPublic: boolean }) {
  // Nothing returned = the save failed (the store said why): the editor stays open.
  const saved = editingEvent.value
    ? await timelineStore.updateEvent(props.worldId, editingEvent.value.id, payload)
    : await timelineStore.createEvent(props.worldId, { ...payload, sortOrder: orderedEvents.value.length });
  if (saved) dialogOpen.value = false;
}

/** Moves an event one step earlier / later: orders are rewritten 0..n-1 (no number to remember). */
async function moveEvent(index: number, delta: -1 | 1) {
  const list = [...orderedEvents.value];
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
  dialog.showDialog(
    t('timeline.section.deleteTitle'),
    t('timeline.section.deleteMsg', { title: event.title }),
    t('common.tooltipDelete'),
    async () => { await timelineStore.deleteEvent(props.worldId, event.id); },
    t('timeline.section.deletingMsg', { title: event.title }),
  );
}
</script>

<style scoped lang="scss">
.timeline-section {
  color: var(--color-text-primary);
}

.section-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin-bottom: 40px;

  @media (max-width: 599px) {
    flex-wrap: wrap;
    gap: 10px;
  }
}

.section-title {
  font-family: 'Gloock', serif;
  font-size: 1.5rem;
  font-weight: 400;
  color: var(--color-text-primary);
  margin: 0 0 2px;
}

.section-sub {
  font-size: 0.78rem;
  color: var(--color-text-muted);
  margin: 0;
}

.btn-add {
  background: var(--color-primary-dim);
  border: 1px solid rgba(99, 102, 241, 0.25);
  color: var(--color-primary);
  font-size: 0.82rem;
  padding: 7px 16px;
  border-radius: var(--radius-sm);
  transition: background 150ms, border-color 150ms;

  &:hover {
    background: rgba(99, 102, 241, 0.18);
    border-color: rgba(99, 102, 241, 0.45);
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
  background: var(--color-bg-subtle);
  border: 1px solid var(--color-border);
  display: flex;
  align-items: center;
  justify-content: center;
}

.empty-title {
  font-family: 'Gloock', serif;
  font-size: 1.1rem;
  color: var(--color-text-secondary);
}

.empty-sub {
  font-size: 0.82rem;
  color: var(--color-text-muted);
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
    rgba(99, 102, 241, 0.60) 0%,
    rgba(99, 102, 241, 0.20) 70%,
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
  background: var(--color-primary);
  border: 2px solid var(--color-bg-base);
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.20), 0 0 12px rgba(99, 102, 241, 0.30);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  z-index: 1;
  transition: box-shadow 150ms ease;

  &--private {
    background: var(--color-text-disabled);
    box-shadow: 0 0 0 3px rgba(107, 114, 128, 0.15);
    color: var(--color-text-muted);
  }

  &--add {
    background: transparent;
    border: 2px dashed rgba(99, 102, 241, 0.40);
    box-shadow: none;
    color: var(--color-primary);
  }
}

.tl-row:hover .tl-dot:not(.tl-dot--private):not(.tl-dot--add) {
  box-shadow: 0 0 0 4px rgba(99, 102, 241, 0.25), 0 0 20px rgba(99, 102, 241, 0.45);
}

// ---- Accordion ----
.tl-expansion {
  flex: 1;
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border);
  box-shadow: 0 2px 12px rgba(99, 102, 241, 0.08), 0 1px 4px rgba(0, 0, 0, 0.04);
  border-radius: var(--radius-md);
  overflow: hidden;
  transition: all 200ms cubic-bezier(0.25, 0.8, 0.5, 1);

  &:hover {
    border-color: var(--color-border-hover);
    box-shadow: 0 8px 28px rgba(99, 102, 241, 0.12), 0 2px 6px rgba(0, 0, 0, 0.05);
  }

  :deep(.q-expansion-item__container) {
    background: transparent;
  }

  :deep(.q-item) {
    padding: 14px 16px;
    min-height: unset;
    background: transparent;

    &:hover { background: var(--color-primary-soft); }
  }

  :deep(.q-item__section--side) {
    color: rgba(99, 102, 241, 0.45);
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
  color: var(--color-accent);
  background: var(--color-accent-dim);
  border: 1px solid rgba(245, 158, 11, 0.25);
  border-radius: var(--radius-sm);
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
  color: var(--color-text-primary);
  line-height: 1.35;
}

// ---- Description ----
.tl-description {
  padding: 14px 16px 16px;
  border-top: 1px solid var(--color-border);
  font-size: 0.88rem;
  line-height: 1.75;
  color: var(--color-text-secondary);

  :deep(p) { margin: 0 0 0.7em 0; }
  :deep(p:last-child) { margin-bottom: 0; }
  :deep(strong) { color: var(--color-text-primary); font-weight: 600; }
  :deep(em) { color: var(--color-accent); font-style: italic; }
  :deep(h1), :deep(h2), :deep(h3) {
    font-family: 'Gloock', serif;
    font-weight: 400;
    color: var(--color-text-primary);
    margin: 1em 0 0.3em;
  }
  :deep(blockquote) {
    border-left: 3px solid rgba(245, 158, 11, 0.35);
    padding-left: 14px;
    color: var(--color-text-muted);
    margin: 0.7em 0;
    font-style: italic;
  }
  :deep(ul), :deep(ol) { padding-left: 1.5rem; margin: 0.5em 0; }
  :deep(li) { margin: 0.2em 0; }
  :deep(hr) {
    border: none;
    height: 1px;
    background: linear-gradient(to right, transparent, var(--color-border-strong), transparent);
    margin: 1.2em 0;
  }
}

// ---- Add label ----
.tl-add-label {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--color-primary);
  padding: 12px 0;
}

@media (hover: none) {
  .tl-actions { opacity: 1; }

  .tl-actions :deep(.q-btn) {
    min-width: 40px;
    min-height: 40px;
  }
}


.tl-actions--visible {
  opacity: 1 !important;
}
</style>
