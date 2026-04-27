<template>
  <q-dialog model-value persistent maximized transition-show="fade" transition-hide="fade" @keyup.esc="$emit('close')">
    <div class="viewer-root">
      <!-- Barre top -->
      <div class="viewer-topbar">
        <button class="topbar-back" @click="$emit('close')">
          <q-icon name="arrow_back" size="18px" />
          Retour
        </button>
        <div class="topbar-tags">
          <span v-for="tag in article.tags" :key="tag" class="topbar-tag">{{ tag }}</span>
        </div>
        <div class="topbar-actions">
          <q-btn
            v-if="isOwner"
            flat no-caps dense
            icon="edit" label="Modifier"
            color="grey-5"
            size="sm"
            @click="$emit('edit')"
          />
          <q-btn flat round dense icon="close" color="grey-5" size="sm" @click="$emit('close')" />
        </div>
      </div>

      <!-- Page -->
      <div class="viewer-scroll">
        <article class="viewer-page">
          <!-- Ornement haut -->
          <div class="page-ornament">
            <span class="ornament-line" />
            <q-icon name="auto_awesome" size="16px" class="ornament-icon" />
            <span class="ornament-line" />
          </div>

          <!-- Titre -->
          <h1 class="page-title">{{ article.title }}</h1>

          <!-- Visibilité -->
          <div class="page-meta">
            <q-icon
              :name="article.isPublic ? 'visibility' : 'lock'"
              :color="article.isPublic ? 'amber-5' : 'grey-6'"
              size="13px"
            />
            <span>{{ article.isPublic ? 'Publié aux joueurs' : 'Privé — MJ seulement' }}</span>
          </div>

          <!-- Séparateur -->
          <div class="page-divider" />

          <!-- Contenu -->
          <div class="page-content" v-html="article.content" />

          <!-- Ornement bas -->
          <div class="page-ornament page-ornament--bottom">
            <span class="ornament-line" />
            <q-icon name="hexagon" size="12px" class="ornament-icon ornament-icon--small" />
            <span class="ornament-line" />
          </div>
        </article>
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import type { LoreArticleDto } from 'src/interfaces/api/world/loreArticleDto';

defineProps<{
  article: LoreArticleDto;
  isOwner: boolean;
}>();

defineEmits<{
  close: [];
  edit: [];
}>();
</script>

<style scoped lang="scss">
.viewer-root {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #080604;
}

// ---- Topbar ----
.viewer-topbar {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px 24px;
  background: rgba(13, 9, 5, 0.95);
  border-bottom: 1px solid rgba(229, 91, 19, 0.1);
  flex-shrink: 0;
  backdrop-filter: blur(8px);
}

.topbar-back {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8rem;
  font-weight: 600;
  color: #6b5740;
  background: none;
  border: none;
  cursor: pointer;
  padding: 4px 0;
  transition: color 150ms ease;
  flex-shrink: 0;

  &:hover { color: #e55b13; }
}

.topbar-tags {
  display: flex;
  gap: 6px;
  flex: 1;
}

.topbar-tag {
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: #d18a47;
  background: rgba(209, 138, 71, 0.1);
  border: 1px solid rgba(209, 138, 71, 0.2);
  border-radius: 4px;
  padding: 2px 8px;
}

.topbar-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

// ---- Scroll zone ----
.viewer-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 48px 24px 80px;

  // Déco de fond subtile
  background:
    radial-gradient(ellipse 60% 40% at 50% 0%, rgba(229, 91, 19, 0.04) 0%, transparent 70%),
    #080604;

  &::-webkit-scrollbar { width: 5px; }
  &::-webkit-scrollbar-track { background: #080604; }
  &::-webkit-scrollbar-thumb { background: rgba(229, 91, 19, 0.2); border-radius: 3px; }
}

// ---- Page ----
.viewer-page {
  max-width: 720px;
  margin: 0 auto;
}

// ---- Ornements ----
.page-ornament {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 28px;
}

.page-ornament--bottom {
  margin-top: 48px;
  margin-bottom: 0;
}

.ornament-line {
  flex: 1;
  height: 1px;
  background: linear-gradient(to right, transparent, rgba(201, 162, 39, 0.25), transparent);
}

.ornament-icon {
  color: #c9a227;
  opacity: 0.5;
  flex-shrink: 0;
}

.ornament-icon--small {
  opacity: 0.3;
  color: #6b5740;
}

// ---- Titre ----
.page-title {
  font-family: 'Gloock', serif;
  font-size: clamp(1.8rem, 4vw, 2.8rem);
  font-weight: 400;
  color: #f0e8d8;
  line-height: 1.2;
  margin: 0 0 12px;
  letter-spacing: -0.01em;
}

// ---- Meta ----
.page-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.75rem;
  color: #6b5740;
  margin-bottom: 20px;
}

// ---- Divider ----
.page-divider {
  height: 1px;
  background: linear-gradient(to right, rgba(229, 91, 19, 0.2), rgba(229, 91, 19, 0.05));
  margin-bottom: 32px;
}

// ---- Contenu ----
.page-content {
  font-size: 1rem;
  line-height: 1.8;
  color: #c8b89a;

  :deep(p) { margin: 0 0 1.2em 0; }
  :deep(p:last-child) { margin-bottom: 0; }

  :deep(h1) {
    font-family: 'Gloock', serif;
    font-size: 1.6rem;
    font-weight: 400;
    color: #f0e8d8;
    margin: 1.6em 0 0.5em;
    border-bottom: 1px solid rgba(229, 91, 19, 0.1);
    padding-bottom: 8px;
  }

  :deep(h2) {
    font-family: 'Gloock', serif;
    font-size: 1.25rem;
    font-weight: 400;
    color: #e8d8c0;
    margin: 1.4em 0 0.4em;
  }

  :deep(h3) {
    font-size: 1rem;
    font-weight: 700;
    color: #d18a47;
    margin: 1.2em 0 0.3em;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    font-size: 0.82rem;
  }

  :deep(strong) { color: #f0e4d2; font-weight: 700; }
  :deep(em) { color: #d18a47; font-style: italic; }

  :deep(blockquote) {
    position: relative;
    margin: 1.5em 0;
    padding: 16px 20px 16px 28px;
    background: rgba(201, 162, 39, 0.05);
    border-left: 3px solid rgba(201, 162, 39, 0.4);
    border-radius: 0 6px 6px 0;
    color: #b8a080;
    font-style: italic;
    font-size: 1.05em;
  }

  :deep(hr) {
    border: none;
    margin: 2em auto;
    width: 60%;
    height: 1px;
    background: linear-gradient(to right, transparent, rgba(229, 91, 19, 0.2), transparent);
  }

  :deep(ul), :deep(ol) {
    padding-left: 1.6rem;
    margin: 0.8em 0;
  }
  :deep(li) {
    margin: 0.3em 0;
    color: #c0a882;
  }

  :deep(code) {
    background: rgba(0, 0, 0, 0.3);
    border: 1px solid rgba(229, 91, 19, 0.15);
    padding: 2px 6px;
    border-radius: 4px;
    font-family: 'JetBrains Mono', monospace;
    font-size: 0.85em;
    color: #e55b13;
  }
}
</style>
