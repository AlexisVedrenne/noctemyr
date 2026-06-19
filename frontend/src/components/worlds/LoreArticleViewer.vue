<template>
  <q-dialog model-value persistent maximized transition-show="fade" transition-hide="fade" @keyup.esc="$emit('close')">
    <div class="viewer-root">
      <!-- Barre top -->
      <div class="viewer-topbar">
        <button class="topbar-back" @click="$emit('close')">
          <q-icon name="arrow_back" size="18px" />
          {{ $t('common.back') }}
        </button>
        <div class="topbar-tags">
          <span v-for="tag in article.tags" :key="tag" class="topbar-tag">{{ tag }}</span>
        </div>
        <div class="topbar-actions">
          <q-btn
            v-if="isOwner"
            flat no-caps dense
            icon="edit" :label="$t('common.tooltipEdit')"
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
              :style="{ color: article.isPublic ? 'var(--color-accent)' : 'var(--color-text-muted)' }"
              size="13px"
            />
            <span>{{ article.isPublic ? $t('lore.viewer.visibilityPublic') : $t('lore.viewer.visibilityPrivate') }}</span>
          </div>

          <!-- Séparateur -->
          <div class="page-divider" />

          <!-- Contenu -->
          <div class="page-content" v-html="sanitize(article.content)" />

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
import { useSanitize } from 'src/composables/useSanitize';

const { sanitize } = useSanitize();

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
  height: 100dvh;
  background: var(--color-bg-base);
}

// ---- Topbar ----
.viewer-topbar {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 10px 24px;
  background: var(--color-bg-surface);
  border-bottom: 1px solid var(--color-border);
  flex-shrink: 0;
  backdrop-filter: blur(12px) saturate(1.4);
  -webkit-backdrop-filter: blur(12px) saturate(1.4);

  @media (max-width: 599px) {
    padding: 8px 12px;
    gap: 8px;
  }
}

.topbar-back {
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: 'Inter', sans-serif;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--color-text-muted);
  background: none;
  border: none;
  cursor: pointer;
  padding: 4px 0;
  transition: color 150ms ease;
  flex-shrink: 0;

  &:hover { color: var(--color-text-secondary); }

  @media (max-width: 599px) {
    min-width: 44px;
    min-height: 44px;
    justify-content: center;

    span { display: none; }
  }
}

.topbar-tags {
  display: flex;
  gap: 6px;
  flex: 1;
  flex-wrap: wrap;
  overflow: hidden;

  @media (max-width: 599px) {
    display: none;
  }
}

.topbar-tag {
  font-family: 'Inter', sans-serif;
  font-size: 0.65rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--color-primary);
  background: var(--color-primary-dim);
  border: 1px solid rgba(99, 102, 241, 0.20);
  border-radius: var(--radius-sm);
  padding: 2px 8px;
}

.topbar-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;

  @media (max-width: 599px) {
    :deep(.q-btn) {
      min-width: 44px;
      min-height: 44px;
    }
  }
}

// ---- Scroll zone ----
.viewer-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 48px 24px 80px;
  background: var(--color-bg-base);

  @media (max-width: 1023px) {
    padding: 32px 16px 60px;
  }

  @media (max-width: 599px) {
    padding: 20px 12px 40px;
  }

  &::-webkit-scrollbar { width: 5px; }
  &::-webkit-scrollbar-track { background: transparent; }
  &::-webkit-scrollbar-thumb { background: rgba(99, 102, 241, 0.20); border-radius: 3px; }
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
  background: linear-gradient(to right, transparent, var(--color-border-strong), transparent);
}

.ornament-icon {
  color: var(--color-accent);
  opacity: 0.5;
  flex-shrink: 0;
}

.ornament-icon--small {
  opacity: 0.3;
  color: var(--color-text-muted);
}

// ---- Titre ----
.page-title {
  font-family: 'Gloock', serif;
  font-size: clamp(1.8rem, 4vw, 2.8rem);
  font-weight: 400;
  color: var(--color-text-primary);
  line-height: 1.2;
  margin: 0 0 12px;
  letter-spacing: -0.01em;
}

// ---- Meta ----
.page-meta {
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: 'Inter', sans-serif;
  font-size: 0.75rem;
  color: var(--color-text-muted);
  margin-bottom: 20px;
}

// ---- Divider ----
.page-divider {
  height: 1px;
  background: linear-gradient(to right, var(--color-border-strong), transparent);
  margin-bottom: 32px;
}

// ---- Contenu ----
.page-content {
  font-family: 'Inter', sans-serif;
  font-size: 1rem;
  line-height: 1.8;
  color: var(--color-text-secondary);

  :deep(p) { margin: 0 0 1.2em 0; }
  :deep(p:last-child) { margin-bottom: 0; }

  :deep(h1) {
    font-family: 'Gloock', serif;
    font-size: 1.6rem;
    font-weight: 400;
    color: var(--color-text-primary);
    margin: 1.6em 0 0.5em;
    border-bottom: 1px solid var(--color-border);
    padding-bottom: 8px;
  }

  :deep(h2) {
    font-family: 'Gloock', serif;
    font-size: 1.25rem;
    font-weight: 400;
    color: var(--color-text-primary);
    margin: 1.4em 0 0.4em;
  }

  :deep(h3) {
    font-family: 'Inter', sans-serif;
    font-size: 0.85em;
    font-weight: 700;
    color: var(--color-primary);
    margin: 1.2em 0 0.3em;
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }

  :deep(strong) { color: var(--color-text-primary); font-weight: 700; }
  :deep(em) { color: var(--color-accent); font-style: italic; }

  :deep(blockquote) {
    margin: 1.5em 0;
    padding: 14px 20px 14px 24px;
    background: var(--color-primary-soft);
    border-left: 3px solid var(--color-primary);
    border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
    color: var(--color-text-secondary);
    font-style: italic;
    font-size: 1.05em;
  }

  :deep(hr) {
    border: none;
    margin: 2em auto;
    width: 60%;
    height: 1px;
    background: linear-gradient(to right, transparent, var(--color-border-strong), transparent);
  }

  :deep(ul), :deep(ol) {
    padding-left: 1.6rem;
    margin: 0.8em 0;
  }
  :deep(li) {
    margin: 0.3em 0;
    color: var(--color-text-secondary);
  }

  :deep(code) {
    background: var(--color-bg-subtle);
    border: 1px solid var(--color-border-strong);
    padding: 2px 6px;
    border-radius: var(--radius-sm);
    font-family: 'JetBrains Mono', monospace;
    font-size: 0.85em;
    color: var(--color-primary);
  }
}
</style>
