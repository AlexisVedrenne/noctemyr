<template>
  <article class="jp-view jp-page" tabindex="-1">
    <nav class="jp-page-nav">
      <button type="button" class="jp-back" @click="emit('back')">
        <q-icon name="mdi-arrow-left" size="18px" />{{ t('game.journalPanel.back') }}
      </button>
      <span class="jp-page-pos">{{ position }}</span>
      <button type="button" class="jp-nav-btn" :disabled="!prevEntry" :aria-label="t('game.journalPanel.prev')" @click="prevEntry && emit('open', prevEntry)">
        <q-icon name="mdi-chevron-left" size="20px" />
        <q-tooltip v-if="prevEntry" class="sg-pop" anchor="bottom middle" self="top middle" :offset="[0, 6]">{{ prevEntry.title }}</q-tooltip>
      </button>
      <button type="button" class="jp-nav-btn" :disabled="!nextEntry" :aria-label="t('game.journalPanel.next')" @click="nextEntry && emit('open', nextEntry)">
        <q-icon name="mdi-chevron-right" size="20px" />
        <q-tooltip v-if="nextEntry" class="sg-pop" anchor="bottom middle" self="top middle" :offset="[0, 6]">{{ nextEntry.title }}</q-tooltip>
      </button>
    </nav>

    <div class="jp-page-scroll">
      <header class="jp-page-head">
        <p class="jp-page-kicker">{{ pageDate }}</p>
        <h2 class="jp-page-title">{{ entry.title }}</h2>
        <p class="jp-page-meta">
          <span>{{ entry.author?.pseudo ?? t('world.memberList.roleMj') }}</span>
          <span v-if="isMJ" class="jp-badge" :class="{ 'jp-badge--public': entry.isPublic }">
            <q-icon :name="entry.isPublic ? 'mdi-eye-outline' : 'mdi-lock-outline'" size="12px" />
            {{ entry.isPublic ? t('game.journalPanel.badgePublic') : t('game.journalPanel.badgePrivate') }}
          </span>
        </p>
        <div v-if="isMJ" class="jp-page-acts">
          <button type="button" class="jp-text-btn" @click="emit('togglePublic')">
            <q-icon :name="entry.isPublic ? 'mdi-eye-off-outline' : 'mdi-eye-outline'" size="16px" />
            {{ entry.isPublic ? t('game.journalPanel.tooltipMakePrivate') : t('game.journalPanel.tooltipPublish') }}
          </button>
          <button type="button" class="jp-text-btn" @click="emit('edit')">
            <q-icon name="mdi-pencil-outline" size="16px" />{{ t('common.tooltipEdit') }}
          </button>
          <button type="button" class="jp-text-btn jp-text-btn--danger" @click="emit('delete')">
            <q-icon name="mdi-delete-outline" size="16px" />{{ t('common.tooltipDelete') }}
          </button>
        </div>
      </header>
      <!-- Sanitized by renderJournalContent (DOMPurify) -->
      <div v-if="entry.content" class="jp-text" v-html="renderJournalContent(entry.content)" />
      <p v-else class="jp-page-empty">{{ t('game.journalPanel.emptyContent') }}</p>
    </div>
  </article>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { JournalEntryDto } from 'src/interfaces/api/world/journalEntryDto';
import { formatSessionDate, renderJournalContent } from './journalFormat';

/** An entry open as a page, with the previous and the next one. */
const props = defineProps<{
  entry: JournalEntryDto;
  prevEntry: JournalEntryDto | null;
  nextEntry: JournalEntryDto | null;
  position: string;
  isMJ: boolean;
}>();
const emit = defineEmits<{ back: []; open: [entry: JournalEntryDto]; edit: []; delete: []; togglePublic: [] }>();

const { t, locale } = useI18n();
const pageDate = computed(() => formatSessionDate(props.entry.sessionDate ?? props.entry.createdAt, locale.value));
</script>

<style scoped src="./journal.css"></style>

<style scoped>
.jp-text-btn--danger:hover { color: var(--danger); }
.jp-badge--public { color: var(--gold); border-color: var(--line); }
/* Reading page */
.jp-page { outline: none; }
.jp-page-nav { display: flex; align-items: center; gap: 4px; padding: 8px 8px 8px 10px; border-bottom: 1px solid var(--line-soft); flex-shrink: 0; }
.jp-back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 8px 0 4px;
  border: 0;
  border-radius: 4px;
  background: none;
  color: var(--ink);
  font-family: var(--font-display);
  font-size: 0.95rem;
  cursor: pointer;
}
.jp-back:hover { color: var(--gold); }
.jp-page-pos { margin-left: auto; font-size: 0.6875rem; color: var(--ink-muted); }
.jp-nav-btn {
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
  padding: 0;
  border: 1px solid var(--line-soft);
  border-radius: 4px;
  background: none;
  color: var(--ink);
  cursor: pointer;
}
.jp-nav-btn:hover:not(:disabled) { color: var(--gold); border-color: var(--line); }
.jp-nav-btn:disabled { opacity: 0.35; cursor: default; }
.jp-back:focus-visible, .jp-nav-btn:focus-visible { outline: 2px solid var(--gold); outline-offset: 1px; }
.jp-page-scroll { flex: 1; min-height: 0; overflow-y: auto; padding: 18px 18px 28px; }
.jp-page-head { padding-bottom: 14px; margin-bottom: 16px; border-bottom: 1px solid var(--line); }
.jp-page-kicker { margin: 0 0 4px; font-size: 0.6875rem; letter-spacing: 0.12em; text-transform: uppercase; color: var(--gold); }
.jp-page-title { margin: 0; font-family: var(--font-display); font-weight: 400; font-size: 1.6rem; line-height: 1.15; letter-spacing: normal; color: var(--ink); overflow-wrap: anywhere; }
.jp-page-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin: 8px 0 0; font-size: 0.75rem; color: var(--ink-muted); }
.jp-page-acts { display: flex; flex-wrap: wrap; gap: 4px 10px; margin-top: 10px; }
.jp-page-empty { margin: 0; color: var(--ink-muted); font-style: italic; }
/* Entry text (v-html: :deep) */
.jp-text {
  font-size: 0.875rem;
  line-height: 1.75;
  color: var(--ink);
}
.jp-text :deep(p) { margin: 0 0 12px; color: inherit; line-height: inherit; }
.jp-text :deep(p:last-child) { margin-bottom: 0; }
.jp-text :deep(h1), .jp-text :deep(h2), .jp-text :deep(h3) { font-family: var(--font-display); font-weight: 400; color: var(--gold); margin: 20px 0 8px; line-height: 1.2; letter-spacing: normal; }
.jp-text :deep(h1) { font-size: 1.4em; }
.jp-text :deep(h2) { font-size: 1.2em; }
.jp-text :deep(h3) { font-size: 1.05em; }
.jp-text :deep(ul), .jp-text :deep(ol) { padding-left: 20px; margin: 0 0 12px; }
.jp-text :deep(li) { margin-bottom: 4px; }
.jp-text :deep(blockquote) { margin: 12px 0; padding-left: 14px; border-left: 3px solid var(--gold-line); color: var(--ink-muted); font-style: italic; }
.jp-text :deep(hr) { border: 0; border-top: 1px solid var(--line); margin: 18px 0; }
.jp-text :deep(strong) { font-weight: 600; }
.jp-text :deep(code) { padding: 0 4px; border-radius: 3px; background: var(--night-2); }
.jp-text :deep(a) { color: var(--gold); }
</style>
