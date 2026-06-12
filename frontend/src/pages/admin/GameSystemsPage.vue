<template>
  <q-page class="gamesystems-page">
    <div class="page-orb page-orb--a" />
    <div class="page-orb page-orb--b" />

    <!-- Hero -->
    <section class="hero-section">
      <div class="hero-orb hero-orb--1" />
      <div class="hero-orb hero-orb--2" />
      <div class="hero-orb hero-orb--3" />
      <div class="hero-content">
        <div class="hero-nav">
          <q-btn flat dense round icon="mdi-arrow-left" color="grey-4" :to="{ name: 'admin' }" />
          <span class="hero-eyebrow">Administration</span>
        </div>
        <h1 class="hero-title">Systèmes de jeu</h1>
        <p class="hero-subtitle">Configurez la visibilité, l'ordre et les métadonnées des systèmes disponibles.</p>
        <div v-if="!loading" class="hero-stats">
          <div class="hero-stat">
            <span class="hero-stat-value">{{ store.systems.length }}</span>
            <span class="hero-stat-label">systèmes</span>
          </div>
          <div class="hero-stat-sep" />
          <div class="hero-stat">
            <span class="hero-stat-value">{{ visibleCount }}</span>
            <span class="hero-stat-label">visibles</span>
          </div>
          <div class="hero-stat-sep" />
          <div class="hero-stat">
            <span class="hero-stat-value">{{ implementedCount }}</span>
            <span class="hero-stat-label">implémentés</span>
          </div>
        </div>
      </div>
    </section>

    <!-- Content -->
    <div class="content-area">
      <div class="section-header">
        <q-icon name="mdi-dice-d20-outline" size="20px" color="primary" style="opacity: 0.75" />
        <span class="section-title">Systèmes enregistrés</span>
      </div>

      <div v-if="loading" class="loading-state">
        <q-spinner-dots size="40px" color="primary" />
      </div>

      <div v-else-if="sortedSystems.length > 0" class="systems-list">
        <div
          v-for="sys in sortedSystems"
          :key="sys.id"
          class="sys-row"
          :class="{ 'sys-row--deprecated': sys.isDeprecated }"
        >
          <!-- Identité -->
          <div class="sys-identity">
            <div class="sys-icon-wrap">
              <q-icon v-if="!sys.iconUrl" name="mdi-dice-d20-outline" size="22px" />
              <img v-else :src="sys.iconUrl" class="sys-icon-img" />
            </div>
            <div class="sys-info">
              <div class="sys-label">{{ sys.label }}</div>
              <div class="sys-key">{{ sys.key }}</div>
            </div>
          </div>

          <!-- Badges -->
          <div class="sys-badges">
            <span v-if="sys.hasImplementation" class="badge badge--success">
              <q-icon name="mdi-check-circle" size="12px" />
              implémenté
            </span>
            <span v-else class="badge badge--warning">
              <q-icon name="mdi-alert-circle-outline" size="12px" />
              non implémenté
            </span>
            <span v-if="sys.isDeprecated" class="badge badge--muted">
              <q-icon name="mdi-archive-outline" size="12px" />
              déprécié
            </span>
          </div>

          <!-- Contrôles -->
          <div class="sys-controls">
            <q-toggle
              :model-value="sys.isVisible"
              label="Visible"
              color="primary"
              size="sm"
              :disable="updating === sys.id"
              @update:model-value="(v) => patchField(sys, 'isVisible', v)"
            />
            <q-toggle
              :model-value="sys.isDeprecated"
              label="Déprécié"
              color="warning"
              size="sm"
              :disable="updating === sys.id"
              @update:model-value="(v) => patchField(sys, 'isDeprecated', v)"
            />
          </div>

          <!-- Action -->
          <div class="sys-actions">
            <q-btn
              flat round dense
              icon="mdi-pencil-outline"
              color="primary"
              size="sm"
              :loading="updating === sys.id"
              @click="openEdit(sys)"
            >
              <q-tooltip>Modifier les métadonnées</q-tooltip>
            </q-btn>
          </div>
        </div>
      </div>

      <div v-else class="empty-state">
        <div class="empty-icon">
          <q-icon name="mdi-dice-d20-outline" size="28px" />
        </div>
        <p class="empty-text">Aucun système enregistré</p>
        <p class="empty-sub">Les systèmes sont déclarés dans le code backend.</p>
      </div>
    </div>

    <!-- Dialog édition -->
    <q-dialog v-model="dialog" persistent>
      <div class="gs-dialog">
        <div class="header-bar" />
        <div class="dialog-header">
          <div class="header-icon"><q-icon name="mdi-dice-d20-outline" size="16px" /></div>
          <div class="header-title">{{ editing?.label }}</div>
          <q-btn flat round dense icon="mdi-close" size="sm" color="grey-4" v-close-popup />
        </div>
        <div class="dialog-body">
          <q-input
            v-model="form.description"
            label="Description"
            type="textarea"
            outlined dark color="primary"
            autogrow
            class="dialog-input"
          />
          <q-input
            v-model="form.iconUrl"
            label="URL icône"
            outlined dense dark color="primary"
            class="dialog-input"
          >
            <template #prepend>
              <q-icon name="mdi-image-outline" color="primary" size="18px" />
            </template>
          </q-input>
          <!-- TipTap rules editor -->
          <div class="rules-editor-wrap">
            <div class="rules-editor-label">Contenu des règles</div>
            <div v-if="rulesEditor" class="tiptap-toolbar">
              <button
                v-for="a in toolbarActions" :key="a.icon"
                type="button"
                class="toolbar-btn"
                :class="{ active: a.active?.() }"
                :title="a.label"
                @click="a.command()"
              >
                <q-icon :name="a.icon" size="15px" />
              </button>
            </div>
            <editor-content v-if="rulesEditor" :editor="rulesEditor" class="tiptap-editor" />
          </div>
        </div>
        <div class="dialog-footer">
          <button class="btn-cancel" @click="dialog = false">Annuler</button>
          <q-btn
            unelevated no-caps
            label="Enregistrer"
            class="btn-submit"
            :loading="saving"
            @click="save"
          />
        </div>
      </div>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { useEditor, EditorContent } from '@tiptap/vue-3';
import StarterKit from '@tiptap/starter-kit';
import { markdownToHtml } from 'src/utils/markdownToHtml';
import { GameSystemStore } from 'src/stores/gameSystem';
import type { GameSystemDto } from 'src/interfaces/api/gameSystemDto';

const store = GameSystemStore();
const loading = ref(false);
const updating = ref<string | null>(null);
const dialog = ref(false);
const saving = ref(false);
const editing = ref<GameSystemDto | null>(null);

const form = ref({
  description: null as string | null,
  iconUrl: null as string | null,
});

const visibleCount = computed(() => store.systems.filter((s) => s.isVisible).length);
const implementedCount = computed(() => store.systems.filter((s) => s.hasImplementation).length);
const sortedSystems = computed(() =>
  [...store.systems].sort((a, b) => a.sortOrder - b.sortOrder)
);

const rulesEditor = useEditor({
  extensions: [StarterKit],
  content: '',
  editorProps: { attributes: { class: 'tiptap-content', spellcheck: 'false' } },
});

const toolbarActions = computed(() => [
  { icon: 'format_bold',           label: 'Gras',              active: () => rulesEditor.value?.isActive('bold'),                      command: () => rulesEditor.value?.chain().focus().toggleBold().run() },
  { icon: 'format_italic',         label: 'Italique',          active: () => rulesEditor.value?.isActive('italic'),                    command: () => rulesEditor.value?.chain().focus().toggleItalic().run() },
  { icon: 'title',                 label: 'Titre H1',          active: () => rulesEditor.value?.isActive('heading', { level: 1 }),     command: () => rulesEditor.value?.chain().focus().toggleHeading({ level: 1 }).run() },
  { icon: 'text_fields',           label: 'Titre H2',          active: () => rulesEditor.value?.isActive('heading', { level: 2 }),     command: () => rulesEditor.value?.chain().focus().toggleHeading({ level: 2 }).run() },
  { icon: 'format_list_bulleted',  label: 'Liste',             active: () => rulesEditor.value?.isActive('bulletList'),                command: () => rulesEditor.value?.chain().focus().toggleBulletList().run() },
  { icon: 'format_list_numbered',  label: 'Liste numérotée',   active: () => rulesEditor.value?.isActive('orderedList'),               command: () => rulesEditor.value?.chain().focus().toggleOrderedList().run() },
  { icon: 'format_quote',          label: 'Citation',          active: () => rulesEditor.value?.isActive('blockquote'),                command: () => rulesEditor.value?.chain().focus().toggleBlockquote().run() },
  { icon: 'horizontal_rule',       label: 'Séparateur',        active: () => false,                                                    command: () => rulesEditor.value?.chain().focus().setHorizontalRule().run() },
]);

onBeforeUnmount(() => rulesEditor.value?.destroy());

async function patchField(sys: GameSystemDto, field: 'isVisible' | 'isDeprecated', value: boolean) {
  updating.value = sys.id;
  await store.update(sys.id, {
    description: sys.description,
    rulesContent: sys.rulesContent,
    iconUrl: sys.iconUrl,
    configJson: sys.configJson,
    isVisible: field === 'isVisible' ? value : sys.isVisible,
    isDeprecated: field === 'isDeprecated' ? value : sys.isDeprecated,
    sortOrder: sys.sortOrder,
  });
  updating.value = null;
}

function openEdit(sys: GameSystemDto) {
  editing.value = sys;
  form.value = { description: sys.description, iconUrl: sys.iconUrl };
  rulesEditor.value?.commands.setContent(markdownToHtml(sys.rulesContent));
  dialog.value = true;
}

async function save() {
  if (!editing.value) return;
  saving.value = true;
  await store.update(editing.value.id, {
    description: form.value.description,
    rulesContent: rulesEditor.value?.getHTML() ?? null,
    iconUrl: form.value.iconUrl,
    configJson: editing.value.configJson,
    isVisible: editing.value.isVisible,
    isDeprecated: editing.value.isDeprecated,
    sortOrder: editing.value.sortOrder,
  });
  saving.value = false;
  dialog.value = false;
}

onMounted(async () => {
  loading.value = true;
  await store.fetchAllAdmin();
  loading.value = false;
});
</script>

<style scoped>
.gamesystems-page {
  position: relative;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 28px;
  overflow: hidden;
}

/* Orbes page */
.page-orb {
  position: fixed;
  border-radius: 50%;
  pointer-events: none;
  z-index: 0;
}
.page-orb--a {
  top: 30%;
  right: -100px;
  width: 480px;
  height: 380px;
  background: radial-gradient(ellipse, rgba(20, 184, 166, 0.06) 0%, transparent 70%);
}
.page-orb--b {
  bottom: 10%;
  left: 5%;
  width: 320px;
  height: 260px;
  background: radial-gradient(ellipse, rgba(99, 102, 241, 0.05) 0%, transparent 70%);
}

/* Hero */
.hero-section {
  position: relative;
  background: linear-gradient(135deg, #1A1542 0%, #0D2B2A 45%, #1E1B4B 100%);
  border-radius: 20px;
  padding: 48px 52px 44px;
  overflow: hidden;
  z-index: 1;
}
.hero-orb {
  position: absolute;
  border-radius: 50%;
  pointer-events: none;
}
.hero-orb--1 {
  top: -60px; right: -80px;
  width: 280px; height: 220px;
  background: radial-gradient(ellipse, rgba(20, 184, 166, 0.30) 0%, transparent 70%);
}
.hero-orb--2 {
  bottom: -40px; left: 30%;
  width: 200px; height: 160px;
  background: radial-gradient(ellipse, rgba(99, 102, 241, 0.22) 0%, transparent 70%);
}
.hero-orb--3 {
  top: 10px; left: -40px;
  width: 160px; height: 120px;
  background: radial-gradient(ellipse, rgba(245, 158, 11, 0.07) 0%, transparent 70%);
}

.hero-content { position: relative; z-index: 1; }

.hero-nav {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 16px;
}
.hero-eyebrow {
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: rgba(165, 180, 252, 0.55);
}
.hero-title {
  font-family: 'Gloock', serif;
  font-size: 2.6rem;
  font-weight: 400;
  background: linear-gradient(135deg, #14B8A6 0%, #6366F1 55%, #A78BFA 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  margin: 0 0 10px;
  line-height: 1.2;
}
.hero-subtitle {
  font-family: 'Inter', sans-serif;
  font-size: 14px;
  color: rgba(165, 180, 252, 0.65);
  margin: 0 0 28px;
}
.hero-stats {
  display: flex;
  align-items: center;
}
.hero-stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 0 24px 0 0;
}
.hero-stat-value {
  font-family: 'Inter', sans-serif;
  font-size: 24px;
  font-weight: 700;
  color: #EEF2FF;
  line-height: 1;
}
.hero-stat-label {
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  color: rgba(165, 180, 252, 0.60);
}
.hero-stat-sep {
  width: 1px;
  height: 36px;
  background: rgba(165, 180, 252, 0.16);
  margin: 0 24px 0 0;
  flex-shrink: 0;
}

/* Content area */
.content-area {
  position: relative;
  z-index: 1;
  background: rgba(255, 255, 255, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.70);
  box-shadow:
    0 2px 12px rgba(99, 102, 241, 0.05),
    inset 0 1px 0 rgba(255, 255, 255, 0.80);
  border-radius: 20px;
  padding: 24px 28px 28px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.section-header {
  display: flex;
  align-items: center;
  gap: 8px;
}
.section-title {
  font-family: 'Gloock', serif;
  font-size: 19px;
  color: #1E1B4B;
}

/* Loading */
.loading-state {
  display: flex;
  justify-content: center;
  padding: 40px;
}

/* Systems list */
.systems-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.sys-row {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 16px 20px;
  background: rgba(255, 255, 255, 0.82);
  border: 1px solid rgba(255, 255, 255, 0.60);
  box-shadow:
    0 2px 8px rgba(99, 102, 241, 0.04),
    0 0 0 1px rgba(99, 102, 241, 0.06),
    inset 0 1px 0 rgba(255, 255, 255, 0.80);
  border-radius: 14px;
  transition: all 150ms cubic-bezier(0.25, 0.8, 0.5, 1);
}
.sys-row:hover {
  border-color: rgba(99, 102, 241, 0.18);
  box-shadow:
    0 4px 16px rgba(99, 102, 241, 0.08),
    0 0 0 1px rgba(99, 102, 241, 0.12),
    inset 0 1px 0 rgba(255, 255, 255, 0.90);
  transform: translateY(-1px);
}
.sys-row--deprecated {
  opacity: 0.55;
}

/* Identité */
.sys-identity {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 230px;
}
.sys-icon-wrap {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  flex-shrink: 0;
  background: rgba(20, 184, 166, 0.10);
  border: 1px solid rgba(20, 184, 166, 0.20);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #14B8A6;
}
.sys-icon-img {
  width: 24px;
  height: 24px;
  object-fit: contain;
}
.sys-label {
  font-family: 'Gloock', serif;
  font-size: 15px;
  color: #1E1B4B;
  line-height: 1.3;
}
.sys-key {
  font-family: 'JetBrains Mono', monospace;
  font-size: 11px;
  color: #9CA3AF;
  margin-top: 3px;
}

/* Badges */
.sys-badges {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  min-width: 190px;
}
.badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  font-weight: 500;
  padding: 3px 9px;
  border-radius: 9999px;
  border: 1px solid;
}
.badge--success {
  background: rgba(16, 185, 129, 0.10);
  border-color: rgba(16, 185, 129, 0.25);
  color: #059669;
}
.badge--warning {
  background: rgba(245, 158, 11, 0.10);
  border-color: rgba(245, 158, 11, 0.25);
  color: #D97706;
}
.badge--muted {
  background: rgba(107, 114, 128, 0.08);
  border-color: rgba(107, 114, 128, 0.18);
  color: #9CA3AF;
}

/* Contrôles */
.sys-controls {
  display: flex;
  align-items: center;
  gap: 20px;
  flex: 1;
}

/* Toggle labels visibles sur fond blanc */
.sys-row :deep(.q-toggle__label) {
  color: #6B7280;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
}

/* Action */
.sys-actions {
  flex-shrink: 0;
}

/* Empty */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 52px 24px;
}
.empty-icon {
  width: 56px;
  height: 56px;
  border-radius: 16px;
  background: rgba(99, 102, 241, 0.08);
  border: 1px solid rgba(99, 102, 241, 0.14);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #9CA3AF;
  margin-bottom: 4px;
}
.empty-text {
  font-family: 'Gloock', serif;
  font-size: 16px;
  color: #6B7280;
  margin: 0;
}
.empty-sub {
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: #9CA3AF;
  margin: 0;
}

/* Dialog */
.gs-dialog {
  width: 700px;
  max-width: 96vw;
  display: flex;
  flex-direction: column;
  background: rgba(20, 17, 56, 0.88);
  backdrop-filter: blur(24px) saturate(1.5);
  -webkit-backdrop-filter: blur(24px) saturate(1.5);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 20px;
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.42),
    0 0 0 1px rgba(255, 255, 255, 0.06),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
  overflow: hidden;
  color: #EEF2FF;
}
.header-bar {
  height: 3px;
  background: linear-gradient(90deg, #14B8A6 0%, #6366F1 55%, #A78BFA 100%);
  flex-shrink: 0;
}
.dialog-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px 20px;
  background: rgba(99, 102, 241, 0.08);
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
  flex-shrink: 0;
}
.header-icon {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: rgba(20, 184, 166, 0.15);
  border: 1px solid rgba(20, 184, 166, 0.25);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #14B8A6;
}
.header-title {
  flex: 1;
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
}
.dialog-body {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.dialog-input :deep(.q-field__control) {
  background: rgba(255, 255, 255, 0.05);
  border-radius: 8px;
}
.dialog-input :deep(.q-field--outlined .q-field__control:before) {
  border-color: rgba(167, 139, 250, 0.20);
  border-radius: 8px;
}
.dialog-input :deep(.q-field--outlined.q-field--focused .q-field__control:after) {
  border-color: rgba(99, 102, 241, 0.55);
  border-radius: 8px;
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.12);
}
.dialog-input :deep(.q-field__label) {
  color: rgba(165, 180, 252, 0.55);
  font-family: 'Inter', sans-serif;
}
.dialog-input :deep(.q-field__native),
.dialog-input :deep(.q-field__input) {
  color: #EEF2FF;
  font-family: 'Inter', sans-serif;
  font-size: 14px;
}
.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 20px;
  border-top: 1px solid rgba(167, 139, 250, 0.10);
  flex-shrink: 0;
}
.btn-cancel {
  background: none;
  border: none;
  cursor: pointer;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: rgba(165, 180, 252, 0.55);
  padding: 8px 12px;
  border-radius: 6px;
  transition: color 150ms, background 150ms;
}
.btn-cancel:hover {
  color: rgba(165, 180, 252, 0.90);
  background: rgba(255, 255, 255, 0.05);
}
.btn-submit {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 6px 20px !important;
  border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.40) !important;
}
.btn-submit:hover:not([disabled]) {
  box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important;
  transform: translateY(-1px);
}

/* TipTap rules editor */
.rules-editor-wrap {
  display: flex;
  flex-direction: column;
  gap: 0;
  border: 1px solid rgba(167, 139, 250, 0.20);
  border-radius: 8px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.05);
}
.rules-editor-label {
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: rgba(165, 180, 252, 0.55);
  padding: 8px 12px 6px;
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
}
.tiptap-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  padding: 6px 8px;
  background: rgba(99, 102, 241, 0.06);
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
}
.toolbar-btn {
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: rgba(165, 180, 252, 0.55);
  cursor: pointer;
  transition: background 120ms, color 120ms;
}
.toolbar-btn:hover {
  background: rgba(99, 102, 241, 0.15);
  color: #A78BFA;
}
.toolbar-btn.active {
  background: rgba(99, 102, 241, 0.20);
  color: #818CF8;
}
.tiptap-editor {
  min-height: 180px;
  max-height: 320px;
  overflow-y: auto;
  padding: 12px 14px;
}
.tiptap-editor :deep(.ProseMirror) {
  outline: none;
  font-family: 'Inter', sans-serif;
  font-size: 14px;
  line-height: 1.6;
  color: #EEF2FF;
  min-height: 160px;
}
.tiptap-editor :deep(.ProseMirror p) { margin: 0 0 0.8em; }
.tiptap-editor :deep(.ProseMirror p:last-child) { margin-bottom: 0; }
.tiptap-editor :deep(.ProseMirror h1) {
  font-family: 'Gloock', serif;
  font-size: 1.25rem;
  color: #EEF2FF;
  margin: 0.8em 0 0.4em;
}
.tiptap-editor :deep(.ProseMirror h2) {
  font-family: 'Gloock', serif;
  font-size: 1.05rem;
  color: #C4B5FD;
  margin: 0.7em 0 0.3em;
}
.tiptap-editor :deep(.ProseMirror strong) { color: #EEF2FF; font-weight: 700; }
.tiptap-editor :deep(.ProseMirror em) { color: #FBBF24; font-style: italic; }
.tiptap-editor :deep(.ProseMirror ul),
.tiptap-editor :deep(.ProseMirror ol) { padding-left: 1.5rem; margin: 0.5em 0; }
.tiptap-editor :deep(.ProseMirror li) { margin: 0.2em 0; }
.tiptap-editor :deep(.ProseMirror blockquote) {
  border-left: 3px solid rgba(99, 102, 241, 0.50);
  padding-left: 12px;
  color: rgba(165, 180, 252, 0.70);
  margin: 0.6em 0;
}
.tiptap-editor :deep(.ProseMirror hr) {
  border: none;
  border-top: 1px solid rgba(167, 139, 250, 0.20);
  margin: 1em 0;
}
.tiptap-editor :deep(.ProseMirror .is-editor-empty:first-child::before) {
  content: attr(data-placeholder);
  color: rgba(165, 180, 252, 0.28);
  pointer-events: none;
  float: left;
  height: 0;
}
</style>
