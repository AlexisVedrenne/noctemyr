<template>
  <section class="lore-section">
    <!-- Header -->
    <div class="section-header">
      <div>
        <h3 class="section-title">Chroniques & Lore</h3>
        <p class="section-sub">{{ articles.length }} article{{ articles.length > 1 ? 's' : '' }}</p>
      </div>
      <q-btn
        v-if="isOwner"
        no-caps unelevated
        icon="add" label="Écrire un article"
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
        <div class="empty-title">Aucun récit pour l'instant</div>
        <div class="empty-sub" v-if="isOwner">Commencez à écrire l'histoire de votre univers.</div>
      </div>
      <q-btn v-if="isOwner" no-caps unelevated icon="edit" label="Écrire le premier article" class="btn-add" @click="openCreate" />
    </div>

    <!-- Grille cards -->
    <div v-else class="lore-grid">
      <div
        v-for="article in articles"
        :key="article.id"
        class="lore-card"
        @click="openReader(article)"
      >
        <!-- Header card décoratif -->
        <div class="card-header" :style="cardGradient(article)">
          <div class="card-header__noise" />
          <div class="card-header__bottom">
            <q-icon
              :name="article.isPublic ? 'visibility' : 'lock'"
              :color="article.isPublic ? 'amber-4' : 'grey-6'"
              size="14px"
            />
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
            <div v-if="isOwner" class="card-owner-actions" @click.stop>
              <q-btn flat round dense size="xs" icon="edit" color="grey-6" @click="openEdit(article)">
                <q-tooltip>Modifier</q-tooltip>
              </q-btn>
              <q-btn flat round dense size="xs" icon="delete" color="negative" @click="onDelete(article)">
                <q-tooltip>Supprimer</q-tooltip>
              </q-btn>
            </div>
          </div>
        </div>
      </div>

      <!-- Ajouter card -->
      <div v-if="isOwner" class="lore-card lore-card--add" @click="openCreate">
        <q-icon name="add" size="2rem" color="accent" />
        <span class="add-label">Nouvel article</span>
      </div>
    </div>

    <!-- Reader overlay -->
    <LoreArticleViewer
      v-if="viewerArticle"
      :article="viewerArticle"
      :isOwner="isOwner"
      @close="viewerArticle = null"
      @edit="openEdit(viewerArticle!); viewerArticle = null"
    />

    <!-- Editor dialog -->
    <LoreArticleEditor
      v-if="dialogOpen"
      :initial="editingArticle"
      @save="onSave"
      @cancel="dialogOpen = false"
    />
  </section>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { LoreStore } from 'src/stores/lore';
import type { LoreArticleDto } from 'src/interfaces/api/world/loreArticleDto';
import LoreArticleEditor from './LoreArticleEditor.vue';
import LoreArticleViewer from './LoreArticleViewer.vue';
import dialog from 'src/plugin/dialog';

const props = defineProps<{
  worldId: string;
  isOwner: boolean;
  characterId?: string;
}>();

const loreStore = LoreStore();
const dialogOpen = ref(false);
const editingArticle = ref<LoreArticleDto | null>(null);
const viewerArticle = ref<LoreArticleDto | null>(null);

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

// Gradients décoratifs déterministes par article
const GRADIENTS = [
  'linear-gradient(135deg, #1a0f08 0%, #2d1a0a 40%, #1f1208 100%)',
  'linear-gradient(135deg, #0d1520 0%, #162535 40%, #0a1018 100%)',
  'linear-gradient(135deg, #120a1e 0%, #1e1030 40%, #0e0815 100%)',
  'linear-gradient(135deg, #0f1a10 0%, #1a2e14 40%, #0c1409 100%)',
  'linear-gradient(135deg, #1e0e0e 0%, #2e1212 40%, #180a0a 100%)',
];

const ACCENT_COLORS = [
  'rgba(229, 91, 19, 0.35)',
  'rgba(74, 107, 154, 0.4)',
  'rgba(123, 79, 166, 0.35)',
  'rgba(125, 166, 63, 0.3)',
  'rgba(201, 162, 39, 0.35)',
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
  return text.length > 120 ? text.slice(0, 120) + '…' : text || 'Aucun contenu.';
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
  if (editingArticle.value) {
    await loreStore.updateArticle(props.worldId, editingArticle.value.id, payload);
  } else {
    const createPayload = props.characterId
      ? { ...payload, characterId: props.characterId }
      : payload;
    await loreStore.createArticle(props.worldId, createPayload);
  }
  dialogOpen.value = false;
}

function onDelete(article: LoreArticleDto) {
  dialog.showDialog(
    'Supprimer l\'article',
    `Supprimer "${article.title}" ? Cette action est irréversible.`,
    'Supprimer',
    async () => { await loreStore.deleteArticle(props.worldId, article.id); },
    `Suppression de "${article.title}"...`,
  );
}
</script>

<style scoped lang="scss">
.lore-section {
  color: #f0e8d8;
}

.section-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  margin-bottom: 28px;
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

// ---- Grille ----
.lore-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 20px;
}

// ---- Card ----
.lore-card {
  background: rgba(26, 18, 9, 0.85);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(229, 91, 19, 0.12);
  border-radius: 10px;
  overflow: hidden;
  cursor: pointer;
  transition: border-color 200ms cubic-bezier(0.25, 0.8, 0.5, 1),
              transform 200ms cubic-bezier(0.25, 0.8, 0.5, 1),
              box-shadow 200ms cubic-bezier(0.25, 0.8, 0.5, 1);

  &:hover {
    border-color: rgba(229, 91, 19, 0.35);
    transform: translateY(-4px);
    box-shadow: 0 8px 32px rgba(229, 91, 19, 0.12);
  }

  &--add {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 180px;
    border-style: dashed;
    border-color: rgba(229, 91, 19, 0.18);
    background: rgba(26, 18, 9, 0.4);
    gap: 8px;

    &:hover {
      background: rgba(229, 91, 19, 0.05);
      border-color: rgba(229, 91, 19, 0.4);
    }
  }
}

.add-label {
  font-size: 0.82rem;
  font-weight: 600;
  color: #e55b13;
}

// ---- Card header ----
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
  color: #f0e8d8;
  line-height: 1.3;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.card-excerpt {
  font-size: 0.78rem;
  color: #a08060;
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
  color: #d18a47;
  background: rgba(209, 138, 71, 0.12);
  border: 1px solid rgba(209, 138, 71, 0.2);
  border-radius: 4px;
  padding: 2px 7px;
}

.card-owner-actions {
  display: flex;
  opacity: 0;
  transition: opacity 150ms ease;

  .lore-card:hover & { opacity: 1; }
}
</style>
