<template>
  <section class="lore-section">
    <!-- Header -->
    <div class="section-header">
      <div>
        <h3 class="section-title">{{ $t('lore.section.title') }}</h3>
        <p class="section-sub">{{ $t('lore.section.articleCount', articles.length) }}</p>
      </div>
      <q-btn
        v-if="isOwner"
        no-caps unelevated
        icon="add" :label="$t('lore.section.writeBtn')"
        class="btn-add"
        @click="openCreate"
      />
    </div>

    <!-- Loading -->
    <div v-if="loreStore.loading" class="empty-state column items-center">
      <q-spinner-grid color="accent" size="2.5rem" />
    </div>

    <!-- Empty -->
    <div v-else-if="articles.length === 0" class="empty-state column items-center q-gutter-md">
      <div class="empty-icon-wrap">
        <q-icon name="menu_book" size="3rem" color="grey-8" />
      </div>
      <div class="empty-text">
        <div class="empty-title">{{ $t('lore.section.emptyTitle') }}</div>
        <div class="empty-sub" v-if="isOwner">{{ characterId ? $t('lore.section.emptySubCharacter') : $t('lore.section.emptySubOwner') }}</div>
      </div>
      <q-btn v-if="isOwner" no-caps unelevated icon="edit" :label="$t('lore.section.writeFirstBtn')" class="btn-add" @click="openCreate" />
    </div>

    <!-- Grille cards -->
    <div v-else class="lore-grid">
      <div
        v-for="article in articles"
        :key="article.id"
        class="lore-card"
        role="button"
        tabindex="0"
        :aria-label="$t('lore.section.open', { title: article.title })"
        @click="openReader(article)"
        @keydown.enter.self="openReader(article)"
      >
        <!-- Header card décoratif -->
        <div class="card-header" :style="cardGradient(article)">
          <div class="card-header__noise" />
          <div class="card-header__bottom">
            <q-icon
              :name="article.isPublic ? 'visibility' : 'lock'"
              :color="article.isPublic ? 'amber-4' : 'grey-5'"
              size="14px"
              :aria-label="visibilityLabel(article)"
            >
              <q-tooltip>{{ visibilityLabel(article) }}</q-tooltip>
            </q-icon>
          </div>
        </div>

        <!-- Corps -->
        <div class="card-body">
          <div class="card-title">{{ article.title }}</div>
          <div class="card-excerpt">{{ excerpt(article.content) }}</div>
          <div class="card-footer">
            <div class="card-tags">
              <span v-for="tag in article.tags.slice(0, 3)" :key="tag" class="tag">{{ tag }}</span>
            </div>
            <div v-if="isOwner && article.canEdit !== false" class="card-owner-actions" @click.stop @keydown.stop>
              <q-btn flat round dense size="sm" icon="edit" color="grey-7" :aria-label="$t('common.tooltipEdit')" @click="openEdit(article)">
                <q-tooltip>{{ $t('common.tooltipEdit') }}</q-tooltip>
              </q-btn>
              <q-btn flat round dense size="sm" icon="delete" color="negative" :aria-label="$t('common.tooltipDelete')" @click="onDelete(article)">
                <q-tooltip>{{ $t('common.tooltipDelete') }}</q-tooltip>
              </q-btn>
            </div>
          </div>
        </div>
      </div>

      <!-- Ajouter card -->
      <div v-if="isOwner" class="lore-card lore-card--add" role="button" tabindex="0" @click="openCreate" @keydown.enter="openCreate">
        <q-icon name="add" size="2rem" color="accent" />
        <span class="add-label">{{ $t('lore.section.newArticleLabel') }}</span>
      </div>
    </div>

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
import { LoreStore } from 'src/stores/lore';
import type { LoreArticleDto } from 'src/interfaces/api/world/loreArticleDto';
import LoreArticleEditor from './LoreArticleEditor.vue';
import LoreArticleViewer from './LoreArticleViewer.vue';
import dialog from 'src/plugin/dialog';
import session from 'src/plugin/localStorage';

const props = withDefaults(defineProps<{
  worldId: string;
  /** May write here (world owner, or owner of the character). */
  isOwner: boolean;
  characterId?: string | undefined;
  /** World owner (private = theirs alone); otherwise private = a draft for its author and the world owner. Defaults to isOwner. */
  allowPrivate?: boolean | undefined;
}>(), { characterId: undefined, allowPrivate: undefined });

const { t } = useI18n();
const loreStore = LoreStore();
const dialogOpen = ref(false);
const editingArticle = ref<LoreArticleDto | null>(null);
const viewerArticle = ref<LoreArticleDto | null>(null);
const currentUserId = session.getUser()?.id ?? '';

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
  } else {
    await loreStore.fetchByWorld(props.worldId);
  }
});

// Gradients décoratifs déterministes par article — palette indigo design system
const GRADIENTS = [
  'linear-gradient(135deg, #1A1542 0%, #2D1B69 40%, #1E1B4B 100%)',
  'linear-gradient(135deg, #0F1A35 0%, #1A2D50 40%, #0D1626 100%)',
  'linear-gradient(135deg, #1A1042 0%, #26155A 40%, #160E38 100%)',
  'linear-gradient(135deg, #1E1B4B 0%, #312E81 40%, #1A1542 100%)',
  'linear-gradient(135deg, #1A1530 0%, #2D1B69 40%, #181335 100%)',
];

const ACCENT_COLORS = [
  'rgba(99, 102, 241, 0.40)',
  'rgba(129, 140, 248, 0.35)',
  'rgba(167, 139, 250, 0.40)',
  'rgba(245, 158, 11, 0.30)',
  'rgba(196, 181, 253, 0.35)',
];

function cardGradient(article: LoreArticleDto): Record<string, string> {
  const idx = article.id.charCodeAt(0) % GRADIENTS.length;
  const accent = ACCENT_COLORS[idx] ?? ACCENT_COLORS[0]!;
  return {
    background: GRADIENTS[idx] ?? GRADIENTS[0]!,
    boxShadow: `inset 0 -1px 0 ${accent}`,
  };
}

function excerpt(html: string): string {
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return text.length > 120 ? text.slice(0, 120) + '…' : text || t('lore.section.noContent');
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
  dialog.showDialog(
    t('lore.section.deleteTitle'),
    t('lore.section.deleteMsg', { title: article.title }),
    t('common.tooltipDelete'),
    async () => { await loreStore.deleteArticle(props.worldId, article.id); },
    t('lore.section.deletingMsg', { title: article.title }),
  );
}
</script>

<style scoped lang="scss">
.lore-section {
  color: var(--color-text-primary);
}

.section-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin-bottom: 28px;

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

// ---- Grille ----
.lore-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 20px;

  @media (max-width: 599px) {
    grid-template-columns: 1fr;
    gap: 12px;
  }
}

// ---- Card ----
.lore-card {
  background: var(--color-bg-elevated);
  border: 1px solid var(--color-border);
  box-shadow: 0 2px 12px rgba(99, 102, 241, 0.08), 0 1px 4px rgba(0, 0, 0, 0.04);
  border-radius: var(--radius-md);
  overflow: hidden;
  cursor: pointer;
  transition: all 200ms cubic-bezier(0.25, 0.8, 0.5, 1);

  &:hover {
    border-color: var(--color-border-hover);
    transform: translateY(-3px);
    box-shadow: 0 8px 28px rgba(99, 102, 241, 0.14), 0 2px 8px rgba(0, 0, 0, 0.06);
  }

  &--add {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 180px;
    border-style: dashed;
    border-color: var(--color-border-strong);
    background: var(--color-bg-elevated);
    box-shadow: none;
    gap: 8px;

    &:hover {
      background: var(--color-primary-dim);
      border-color: var(--color-primary);
    }
  }
}

.add-label {
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--color-primary);
}

// ---- Card header (zone décorative sombre, garde le fond indigo foncé) ----
.card-header {
  height: 100px;
  position: relative;
  overflow: hidden;
}

.card-header__noise {
  position: absolute;
  inset: 0;
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.04'/%3E%3C/svg%3E");
  opacity: 0.6;
}

.card-header__bottom {
  position: absolute;
  bottom: 8px;
  right: 10px;
}

// ---- Card body ----
.card-body {
  padding: 14px 16px 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.card-title {
  font-family: 'Gloock', serif;
  font-size: 1rem;
  font-weight: 400;
  color: var(--color-text-primary);
  line-height: 1.3;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.card-excerpt {
  font-size: 0.78rem;
  color: var(--color-text-secondary);
  line-height: 1.5;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  flex: 1;
}

.card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 4px;
}

.card-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.tag {
  font-size: 0.65rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-primary);
  background: var(--color-primary-dim);
  border: 1px solid rgba(99, 102, 241, 0.20);
  border-radius: var(--radius-sm);
  padding: 2px 7px;
}

.card-owner-actions {
  display: flex;
  opacity: 0;
  transition: opacity 150ms ease;

  .lore-card:hover & { opacity: 1; }

  @media (max-width: 1023px) {
    opacity: 1;
  }
}

@media (hover: none) {
  .lore-card:hover { transform: none; }
}

@media (max-width: 1023px) {
  .lore-card:hover { transform: none; }

  .card-owner-actions :deep(.q-btn) {
    min-width: 44px;
    min-height: 44px;
  }
}
</style>
