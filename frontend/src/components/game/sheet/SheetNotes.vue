<template>
  <div class="nt">
    <div class="nt-head">
      <span class="nt-count">{{ t('game.notes.count', notes.length) }}</span>
      <q-btn v-if="canWrite" flat dense no-caps icon="mdi-plus" :label="t('game.notes.add')" class="nt-add" @click="openDialog(null)" />
    </div>

    <q-input
      v-if="notes.length > 3"
      v-model="search"
      dense outlined dark clearable
      :placeholder="t('game.notes.search')"
      :aria-label="t('game.notes.search')"
      class="nt-search"
    >
      <template #prepend><q-icon name="mdi-magnify" size="16px" /></template>
    </q-input>

    <div v-if="loading" class="nt-state"><q-spinner size="20px" /></div>
    <div v-else-if="error" class="nt-state nt-state--error" role="alert">
      <span>{{ error }}</span>
      <q-btn flat dense no-caps :label="t('game.notes.retry')" @click="load" />
    </div>
    <div v-else-if="!notes.length" class="nt-state">
      <q-icon name="mdi-notebook-outline" size="28px" />
      <span>{{ canWrite ? t('game.notes.emptyWriter') : t('game.notes.empty') }}</span>
    </div>
    <div v-else-if="!shown.length" class="nt-state">{{ t('game.notes.noMatch') }}</div>

    <ul v-else class="nt-list">
      <li v-for="note in shown" :key="note.id" class="nt-note" :class="{ 'nt-note--open': openId === note.id }">
        <button
          type="button"
          class="nt-title-row"
          :aria-expanded="openId === note.id"
          @click="openId = openId === note.id ? null : note.id"
        >
          <q-icon v-if="note.isPinned" name="mdi-pin" size="14px" class="nt-pin" :aria-label="t('game.notes.pinned')" />
          <span class="nt-title">{{ note.title }}</span>
          <span class="nt-chip" :class="note.isShared ? 'nt-chip--shared' : 'nt-chip--private'">
            <q-icon :name="note.isShared ? 'mdi-account-group-outline' : 'mdi-lock-outline'" size="12px" />
            {{ note.isShared ? t('game.notes.shared') : t('game.notes.private') }}
          </span>
          <q-icon name="mdi-chevron-down" size="18px" class="nt-chevron" />
        </button>
        <div class="nt-meta">
          <span v-if="note.authorId !== currentUserId">{{ note.authorPseudo }} · </span>{{ formatDate(note.updatedAt) }}
        </div>
        <div v-if="openId === note.id" class="nt-body">
          <!-- Sanitized by renderJournalContent (DOMPurify) -->
          <div v-if="note.content" class="nt-text" v-html="renderJournalContent(note.content)" />
          <p v-else class="nt-text nt-text--empty">{{ t('game.notes.noText') }}</p>
          <div v-if="note.authorId === currentUserId" class="nt-actions">
            <q-btn
              flat dense no-caps
              :icon="note.isPinned ? 'mdi-pin-off-outline' : 'mdi-pin-outline'"
              :label="note.isPinned ? t('game.notes.unpin') : t('game.notes.pin')"
              @click="togglePin(note)"
            />
            <q-btn flat dense no-caps icon="mdi-pencil-outline" :label="t('game.notes.edit')" @click="openDialog(note)" />
            <q-btn flat dense no-caps icon="mdi-delete-outline" :label="t('game.notes.delete')" class="nt-delete" @click="confirmDelete(note)" />
          </div>
        </div>
      </li>
    </ul>

    <CharacterNoteDialog
      v-model="dialogOpen"
      :note="editing"
      :character-id="characterId"
      :campaign-id="campaignId"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { CharacterNoteStore, noteKey } from 'src/stores/characterNote';
import type { CharacterNoteDto } from 'src/interfaces/api/character/characterNoteDto';
import { renderJournalContent, journalText } from 'src/components/game/journal/journalFormat';
import { useSeuilConfirm } from 'src/composables/ui/useSeuilConfirm';
import { apiErrorMessage } from 'src/plugin/apiError';
import notify from 'src/plugin/notify';
import session from 'src/plugin/localStorage';
import CharacterNoteDialog from './CharacterNoteDialog.vue';

/** The "Notes" tab of a character's sheet: notes of this character in the current campaign. */
const props = defineProps<{
  characterId: string;
  campaignId: string;
  /** Who controls the character (its player, the GM) writes new notes; only the author edits one. */
  canWrite: boolean;
}>();

const { t, locale } = useI18n();
const store = CharacterNoteStore();
const { confirm } = useSeuilConfirm();
const currentUserId = session.getUser()?.id ?? '';

const loading = ref(false);
const error = ref('');
const search = ref<string | null>('');
const openId = ref<string | null>(null);
const dialogOpen = ref(false);
const editing = ref<CharacterNoteDto | null>(null);

const notes = computed(() => store.byKey[noteKey(props.characterId, props.campaignId)] ?? []);
const shown = computed(() => {
  const q = (search.value ?? '').trim().toLowerCase();
  if (!q) return notes.value;
  return notes.value.filter((n) => n.title.toLowerCase().includes(q) || journalText(n.content).toLowerCase().includes(q));
});

async function load(): Promise<void> {
  loading.value = true;
  error.value = '';
  try {
    await store.fetch(props.characterId, props.campaignId);
  } catch (e) {
    error.value = apiErrorMessage(e);
  } finally {
    loading.value = false;
  }
}
watch(() => [props.characterId, props.campaignId] as const, () => { openId.value = null; void load(); }, { immediate: true });

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(locale.value, { day: 'numeric', month: 'short', year: 'numeric' });
}

function openDialog(note: CharacterNoteDto | null): void {
  editing.value = note;
  dialogOpen.value = true;
}

async function togglePin(note: CharacterNoteDto): Promise<void> {
  try {
    await store.update(note, { title: note.title, content: note.content, isShared: note.isShared, isPinned: !note.isPinned });
  } catch (e) {
    notify.errorNotify(apiErrorMessage(e));
  }
}

async function confirmDelete(note: CharacterNoteDto): Promise<void> {
  const ok = await confirm({
    title: t('game.notes.deleteTitle'),
    message: t('game.notes.deleteMsg', { title: note.title }),
    confirmLabel: t('game.notes.delete'),
    cancelLabel: t('common.cancel'),
    danger: true,
  });
  if (!ok) return;
  try {
    await store.remove(note);
  } catch (e) {
    notify.errorNotify(apiErrorMessage(e));
  }
}
</script>

<style scoped>
.nt { display: flex; flex-direction: column; gap: 10px; }
.nt-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.nt-count { font-size: 0.75rem; color: var(--sh-ink-muted); letter-spacing: 0.04em; }
/* Quasar's flat buttons take the game's primary colour (!important): the sheet's accent instead. */
.nt-add { color: var(--sh-accent) !important; }
.nt-search :deep(.q-field__control) { background: var(--sh-surface-raised); }
.nt-state {
  display: flex; flex-direction: column; align-items: center; gap: 8px;
  padding: 24px 12px; color: var(--sh-ink-muted); font-size: 0.8125rem; text-align: center;
}
.nt-state--error { color: #FCA5A5; }
.nt-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.nt-note {
  border: 1px solid var(--sh-line);
  border-radius: 6px;
  background: var(--sh-surface-raised);
  transition: border-color 0.12s;
}
.nt-note--open { border-color: var(--sh-accent); }
.nt-title-row {
  width: 100%; display: flex; align-items: center; gap: 8px;
  padding: 10px 12px 2px; border: 0; background: none; color: inherit; cursor: pointer; text-align: left;
}
.nt-title-row:focus-visible { outline: 2px solid var(--sh-accent); outline-offset: -2px; border-radius: 6px; }
.nt-pin { color: var(--sh-accent); flex: none; }
.nt-title { flex: 1; min-width: 0; font-family: var(--sh-title-font); font-size: 1rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nt-chip {
  flex: none; display: inline-flex; align-items: center; gap: 4px;
  padding: 1px 8px; border-radius: 999px; font-size: 0.6875rem; border: 1px solid;
}
.nt-chip--private { color: var(--sh-ink-muted); border-color: var(--sh-line); }
.nt-chip--shared { color: var(--sh-accent); border-color: var(--sh-accent); }
.nt-chevron { flex: none; color: var(--sh-ink-muted); transition: transform 0.15s; }
.nt-note--open .nt-chevron { transform: rotate(180deg); }
.nt-meta { padding: 0 12px 10px; font-size: 0.6875rem; color: var(--sh-ink-muted); }
.nt-body { padding: 0 12px 10px; border-top: 1px solid var(--sh-line); }
.nt-text { padding-top: 10px; font-size: 0.875rem; line-height: 1.65; overflow-wrap: anywhere; }
.nt-text--empty { color: var(--sh-ink-muted); font-style: italic; margin: 0; }
.nt-text :deep(p) { margin: 0 0 8px; color: inherit; }
.nt-text :deep(ul), .nt-text :deep(ol) { padding-left: 20px; margin: 0 0 8px; }
.nt-text :deep(blockquote) { margin: 8px 0; padding-left: 12px; border-left: 3px solid var(--sh-accent); color: var(--sh-ink-muted); }
.nt-actions { display: flex; flex-wrap: wrap; gap: 4px; justify-content: flex-end; padding-top: 6px; }
.nt-actions .q-btn { color: var(--sh-ink-muted) !important; }
.nt-actions .q-btn:hover { color: var(--sh-accent) !important; }
.nt-actions .nt-delete { color: #FCA5A5 !important; }
@media (prefers-reduced-motion: reduce) { .nt-chevron, .nt-note { transition: none; } }
</style>
