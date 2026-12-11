<template>
  <section class="world-lore" :aria-label="t('lore.section.title')">
    <!-- Not "lore-section": an old global rule (css/components.css) frames that class. -->
    <div v-if="isOwner && articles.length" class="bar">
      <q-btn unelevated no-caps color="primary" icon="mdi-feather" class="seuil-gleam write" :label="t('lore.section.writeBtn')" @click="openCreate" />
    </div>

    <div v-if="loading" class="lore-state" role="status">
      <q-spinner-dots color="primary" size="2.5rem" />
    </div>

    <div v-else-if="!articles.length" class="seuil-list-empty">
      <p>{{ t('lore.section.emptyTitle') }}</p>
      <p v-if="isOwner" class="hint">{{ characterId ? t('lore.section.emptySubCharacter') : t('lore.section.emptySubOwner') }}</p>
      <q-btn v-if="isOwner" unelevated no-caps color="primary" icon="mdi-feather" :label="t('lore.section.writeFirstBtn')" @click="openCreate" />
    </div>

    <!-- Manuscript cards: a golden drop cap, the title, the first lines -->
    <ul v-else class="lore-grid">
      <li v-for="article in articles" :key="article.id" class="page">
        <button type="button" class="page-open" :aria-label="t('lore.section.open', { title: article.title })" @click="openReader(article)" />
        <div class="page-head">
          <span class="cap" aria-hidden="true">{{ dropCap(article.title) }}</span>
          <h3>{{ article.title }}</h3>
        </div>
        <p v-if="excerpt(article.content)" class="text">{{ excerpt(article.content) }}</p>
        <p v-else class="text text--blank">{{ t('lore.section.toWrite') }}</p>
        <div class="page-foot">
          <span v-for="tag in article.tags.slice(0, 3)" :key="tag" class="tag">{{ tag }}</span>
          <span class="spacer" />
          <q-icon v-if="!article.isPublic" name="mdi-lock-outline" size="16px" class="lock" :aria-label="visibilityLabel(article)">
            <q-tooltip>{{ visibilityLabel(article) }}</q-tooltip>
          </q-icon>
          <div v-if="isOwner && article.canEdit !== false" class="tools">
            <q-btn flat round dense icon="mdi-pencil-outline" :aria-label="t('lore.section.editOf', { title: article.title })" @click="openEdit(article)">
              <q-tooltip>{{ t('common.tooltipEdit') }}</q-tooltip>
            </q-btn>
            <q-btn flat round dense icon="mdi-delete-outline" class="tool-delete" :aria-label="t('lore.section.deleteOf', { title: article.title })" @click="onDelete(article)">
              <q-tooltip>{{ t('common.tooltipDelete') }}</q-tooltip>
            </q-btn>
          </div>
        </div>
      </li>
    </ul>

    <!-- Reader overlay -->
    <LoreArticleViewer
      v-if="viewerArticle"
      :article="viewerArticle"
      :isOwner="isOwner && viewerArticle.canEdit !== false"
      @close="viewerArticle = null"
      @edit="openEdit(viewerArticle!); viewerArticle = null"
    />

    <!-- Editor dialog -->
    <LoreArticleEditor
      v-if="dialogOpen"
      :initial="editingArticle"
      :allow-private="allowPrivate ?? isOwner"
      @save="onSave"
      @cancel="dialogOpen = false"
    />
  </section>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQuasar } from 'quasar';
import { LoreStore } from 'src/stores/lore';
import type { LoreArticleDto } from 'src/interfaces/api/world/loreArticleDto';
import LoreArticleEditor from './LoreArticleEditor.vue';
import LoreArticleViewer from './LoreArticleViewer.vue';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import session from 'src/plugin/localStorage';

const props = withDefaults(defineProps<{
  worldId: string;
  /** May write here (world owner, or owner of the character). */
  isOwner: boolean;
  characterId?: string | undefined;
  /** World owner (private = theirs alone); otherwise private = a draft for its author and the world owner. Defaults to isOwner. */
  allowPrivate?: boolean | undefined;
  /** The page already loaded the world's articles. */
  preloaded?: boolean;
}>(), { characterId: undefined, allowPrivate: undefined, preloaded: false });

const { t } = useI18n();
const $q = useQuasar();
const loreStore = LoreStore();
const dialogOpen = ref(false);
const editingArticle = ref<LoreArticleDto | null>(null);
const viewerArticle = ref<LoreArticleDto | null>(null);
const currentUserId = session.getUser()?.id ?? '';
const skipFetch = props.preloaded && !props.characterId;
const loading = computed(() => !skipFetch && loreStore.loading);

/** Who can read it, in words: public, the owner's private note, or a player's draft. */
function visibilityLabel(article: LoreArticleDto): string {
  if (article.isPublic) return t('lore.section.publicTooltip');
  if (article.authorId && article.authorId !== currentUserId) return t('lore.section.playerDraftTooltip');
  return (props.allowPrivate ?? props.isOwner) ? t('lore.section.privateTooltip') : t('lore.section.draftTooltip');
}

const articles = computed(() =>
  props.characterId ? loreStore.characterArticles : loreStore.articles,
);

onMounted(async () => {
  if (props.characterId) {
    await loreStore.fetchByCharacter(props.worldId, props.characterId);
  } else if (!skipFetch) {
    await loreStore.fetchByWorld(props.worldId);
  }
});

/** The first letter of the title (a letter or digit, past quotes and the like). */
function dropCap(title: string): string {
  const m = /[\p{L}\p{N}]/u.exec(title);
  return (m?.[0] ?? '·').toUpperCase();
}

/** The article's first words as plain text; empty when nothing is written yet. */
function excerpt(html: string): string {
  const text = html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  return text.length > 220 ? `${text.slice(0, 220)}…` : text;
}

function openReader(article: LoreArticleDto) {
  viewerArticle.value = article;
}

function openCreate() {
  editingArticle.value = null;
  dialogOpen.value = true;
}

function openEdit(article: LoreArticleDto) {
  editingArticle.value = article;
  dialogOpen.value = true;
}

async function onSave(payload: { title: string; content: string; isPublic: boolean; tags: string[]; order: number }) {
  // The store returns nothing when saving fails (and says why): the editor stays open with the text.
  let saved;
  if (editingArticle.value) {
    saved = await loreStore.updateArticle(props.worldId, editingArticle.value.id, payload);
  } else {
    const createPayload = props.characterId
      ? { ...payload, characterId: props.characterId }
      : payload;
    saved = await loreStore.createArticle(props.worldId, createPayload);
  }
  if (saved) dialogOpen.value = false;
}

function onDelete(article: LoreArticleDto) {
  $q.dialog({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('lore.section.deleteTitle'),
      message: t('lore.section.deleteMsg', { title: article.title }),
      confirmLabel: t('common.tooltipDelete'),
    },
  }).onOk(() => { void loreStore.deleteArticle(props.worldId, article.id); });
}
</script>

<style scoped>
.bar { display: flex; justify-content: flex-end; margin-bottom: 24px; }
.write { min-height: 44px; }
.lore-state { display: flex; justify-content: center; padding: 64px 0; }

.lore-grid {
  list-style: none; margin: 0; padding: 0;
  display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 24px;
}
/* A manuscript page: night paper, a gold thread inside the edge. */
.page {
  position: relative; display: flex; flex-direction: column; gap: 16px;
  min-height: 200px; padding: 24px 24px 16px;
  background: linear-gradient(160deg, var(--night-1) 0%, #081226 100%);
  border: 1px solid var(--line-soft); border-radius: 8px;
  transition: border-color 0.2s, transform 0.25s var(--ease-out);
}
.page::before {
  content: ''; position: absolute; inset: 6px; border: 1px solid rgba(253, 200, 0, 0.08); border-radius: 4px; pointer-events: none;
}
.page:hover { border-color: var(--gold-line); transform: translateY(-3px); }
.page:focus-within { border-color: var(--gold); }
/* The whole page opens the article; the tools sit above. */
.page-open { position: absolute; inset: 0; z-index: 1; border: 0; padding: 0; background: none; cursor: pointer; border-radius: inherit; }
.page-open:focus-visible { box-shadow: none; }
.page-head { display: flex; align-items: flex-start; gap: 16px; }
.cap {
  flex: none; width: 56px; height: 56px; display: grid; place-items: center;
  font-family: var(--font-display); font-size: 2.6rem; line-height: 1; color: var(--gold);
  border: 1px solid var(--line); border-radius: 4px;
  background: radial-gradient(circle at 50% 35%, rgba(253, 200, 0, 0.14), transparent 70%);
}
.page h3 { margin: 4px 0 0; font-size: 1.5rem; line-height: 1.15; color: var(--ink); overflow-wrap: anywhere; }
.text {
  margin: 0; color: #C9D3E8; line-height: 1.6;
  display: -webkit-box; -webkit-line-clamp: 4; line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden;
}
.text--blank { color: var(--ink-muted); font-style: italic; }
.page-foot { margin-top: auto; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-height: 32px; }
.tag {
  font-family: var(--font-mono); font-size: 0.75rem; padding: 2px 8px; border-radius: 4px;
  border: 1px solid var(--line-soft); color: var(--ink-muted);
}
.spacer { flex: 1; }
.lock { color: var(--ink-muted); position: relative; z-index: 2; }
.tools { position: relative; z-index: 2; display: flex; gap: 4px; opacity: 0; transition: opacity 0.2s; }
.page:hover .tools, .page:focus-within .tools { opacity: 1; }
@media (hover: none) { .tools { opacity: 1; } }
.tools .q-btn { color: var(--ink-muted) !important; }
.tools .q-btn:hover { color: var(--gold) !important; }
.tools .tool-delete:hover { color: #F87171 !important; }

@media (max-width: 760px) {
  .lore-grid { grid-template-columns: 1fr; gap: 16px; }
}
</style>
