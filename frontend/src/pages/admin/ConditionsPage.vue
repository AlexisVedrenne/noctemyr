<template>
  <q-page class="conditions-page">
    <div class="page-orb page-orb--a" />

    <!-- Back + header -->
    <div class="page-header">
      <q-btn v-if="isSuperAdmin" flat dense round icon="mdi-arrow-left" color="primary" :to="{ name: 'admin' }" class="q-mr-sm" :aria-label="$t('common.back')" />
      <div>
        <div class="page-eyebrow">Administration</div>
        <h1 class="page-title">Conditions</h1>
      </div>
      <q-btn
        unelevated no-caps
        icon="mdi-plus"
        label="Nouvelle condition"
        class="btn-create q-ml-auto"
        @click="openCreate"
      />
    </div>

    <!-- Grille -->
    <q-inner-loading :showing="!conditionStore.loaded">
      <q-spinner-dots size="40px" color="primary" />
    </q-inner-loading>

    <div class="conditions-grid">
      <div
        v-for="cond in conditionStore.definitions"
        :key="cond.id"
        class="cond-card"
      >
        <!-- Icône + couleur -->
        <div class="cond-icon-wrap" :style="`background: ${cond.color}1a; border-color: ${cond.color}40`">
          <q-icon :name="cond.iconMdi" size="28px" :style="`color: ${cond.color}`" />
        </div>

        <!-- Nom + clé -->
        <div class="cond-info">
          <div class="cond-label">{{ cond.label }}</div>
          <div class="cond-key">{{ cond.key }}</div>
        </div>

        <!-- Color swatch -->
        <div class="cond-color-row">
          <div class="color-swatch" :style="`background: ${cond.color}`" />
          <span class="color-hex">{{ cond.color }}</span>
        </div>

        <!-- Badges animation + aura -->
        <div class="cond-badges">
          <span class="anim-badge" v-if="cond.animationType !== 'none'">
            <q-icon name="mdi-play-circle-outline" size="12px" />
            {{ cond.animationType }} · {{ cond.animationSpeed }}
          </span>
          <span class="aura-badge" v-if="cond.showAura">
            <q-icon name="mdi-circle-outline" size="12px" />
            aura {{ cond.auraSize }}
          </span>
          <span class="no-anim-badge" v-if="cond.animationType === 'none' && !cond.showAura">aucun effet</span>
        </div>

        <!-- Actions -->
        <div class="cond-actions">
          <q-btn flat round dense icon="mdi-pencil-outline" color="primary" size="sm" @click="openEdit(cond)">
            <q-tooltip>Modifier</q-tooltip>
          </q-btn>
          <q-btn flat round dense icon="mdi-delete-outline" color="negative" size="sm" @click="confirmDelete(cond)">
            <q-tooltip>Supprimer</q-tooltip>
          </q-btn>
        </div>
      </div>

      <div v-if="conditionStore.loaded && conditionStore.definitions.length === 0" class="empty-state">
        <q-icon name="mdi-shield-off-outline" size="48px" color="grey-5" />
        <p>Aucune condition définie</p>
        <q-btn unelevated no-caps label="Créer la première" color="primary" @click="openCreate" />
      </div>
    </div>

    <!-- Dialog condition -->
    <q-dialog v-model="dialog" persistent>
      <div class="cond-dialog">
        <div class="header-bar" />
        <div class="dialog-header">
          <div class="header-icon"><q-icon name="mdi-shield-star-outline" size="16px" /></div>
          <div class="header-title">{{ editingCond ? 'Modifier la condition' : 'Nouvelle condition' }}</div>
          <q-btn flat round dense icon="mdi-close" size="sm" color="grey-4" v-close-popup />
        </div>
        <div class="dialog-body">
          <div class="form-row">
            <q-input
              v-model="form.label"
              label="Label *"
              outlined dense dark color="primary"
              class="dialog-input"
            />
            <q-input
              v-model="form.key"
              label="Clé unique *"
              outlined dense dark color="primary"
              class="dialog-input"
              hint="Ex: poisoned, burning"
            />
          </div>

          <div class="form-row form-row--icon">
            <q-input
              v-model="form.iconMdi"
              label="Icône MDI"
              outlined dense dark color="primary"
              class="dialog-input"
              hint="Ex: mdi-skull"
            />
            <div class="icon-preview" :style="`border-color: ${form.color}40; background: ${form.color}1a`">
              <q-icon :name="form.iconMdi" size="24px" :style="`color: ${form.color}`" />
            </div>
          </div>

          <div class="form-row form-row--color">
            <q-input
              v-model="form.color"
              label="Couleur (hex)"
              outlined dense dark color="primary"
              class="dialog-input"
            />
            <input
              type="color"
              :value="form.color"
              @input="form.color = ($event.target as HTMLInputElement).value"
              class="color-picker-native"
            />
          </div>

          <div class="form-row">
            <q-select
              v-model="form.animationType"
              :options="animationTypeOptions"
              label="Animation"
              outlined dense dark color="primary"
              class="dialog-input"
            />
            <q-select
              v-model="form.animationSpeed"
              :options="animationSpeedOptions"
              label="Vitesse"
              outlined dense dark color="primary"
              class="dialog-input"
            />
          </div>

          <div class="form-row form-row--toggle">
            <q-toggle v-model="form.showAura" label="Afficher une aura" color="primary" dark />
            <q-select
              v-if="form.showAura"
              v-model="form.auraSize"
              :options="auraSizeOptions"
              label="Taille"
              outlined dense dark color="primary"
              class="dialog-input"
              style="min-width: 130px"
            />
          </div>
        </div>
        <div class="dialog-footer">
          <button class="btn-cancel" @click="dialog = false">Annuler</button>
          <q-btn
            unelevated no-caps
            label="Enregistrer"
            class="btn-submit"
            :loading="saving"
            :disable="!form.label || !form.key"
            @click="save"
          />
        </div>
      </div>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useQuasar } from 'quasar';
import { ConditionStore } from 'src/stores/condition';
import session from 'src/plugin/localStorage';
import type { ConditionDefinitionDto } from 'src/interfaces/api/map/conditionDefinitionDto';

const $q = useQuasar();
const conditionStore = ConditionStore();
// The admin home is SuperAdmin only (an Admin manages the conditions alone).
const isSuperAdmin = session.getUser()?.roles?.some((r) => r.name === 'SuperAdmin') ?? false;

type ConditionForm = Omit<ConditionDefinitionDto, 'id' | 'createdAt' | 'updatedAt'>;

const emptyForm = (): ConditionForm => ({
  key: '', label: '', iconMdi: 'mdi-shield-star', color: '#6366F1',
  animationType: 'none', animationSpeed: 'normal', showAura: false, auraSize: 'medium',
});

const animationTypeOptions = ['none', 'pulse', 'glow', 'shake', 'flash', 'rotate'];
const animationSpeedOptions = ['slow', 'normal', 'fast'];
const auraSizeOptions = ['small', 'medium', 'large'];

const dialog = ref(false);
const editingCond = ref<ConditionDefinitionDto | null>(null);
const form = ref<ConditionForm>(emptyForm());
const saving = ref(false);

function openCreate() {
  editingCond.value = null;
  form.value = emptyForm();
  dialog.value = true;
}

function openEdit(cond: ConditionDefinitionDto) {
  editingCond.value = cond;
  form.value = {
    key: cond.key, label: cond.label, iconMdi: cond.iconMdi, color: cond.color,
    animationType: cond.animationType, animationSpeed: cond.animationSpeed,
    showAura: cond.showAura, auraSize: cond.auraSize,
  };
  dialog.value = true;
}

async function save() {
  saving.value = true;
  if (editingCond.value) {
    await conditionStore.updateDefinition(editingCond.value.id, form.value);
  } else {
    await conditionStore.createDefinition(form.value);
  }
  saving.value = false;
  dialog.value = false;
}

function confirmDelete(cond: ConditionDefinitionDto) {
  $q.dialog({
    title: 'Supprimer la condition',
    message: `Supprimer définitivement "${cond.label}" ?`,
    cancel: { flat: true, label: 'Annuler', color: 'grey' },
    ok: { unelevated: true, label: 'Supprimer', color: 'negative' },
    persistent: true,
  }).onOk(() => { void conditionStore.deleteDefinition(cond.id); });
}

onMounted(async () => {
  if (!conditionStore.loaded) await conditionStore.fetchDefinitions();
});
</script>

<style scoped>
.conditions-page {
  position: relative;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  overflow: hidden;
}

.page-orb {
  position: fixed; border-radius: 50%; pointer-events: none; z-index: 0;
}
.page-orb--a {
  top: 20%; right: -100px; width: 400px; height: 320px;
  background: radial-gradient(ellipse, rgba(245, 158, 11, 0.06) 0%, transparent 70%);
}

.page-header {
  position: relative; z-index: 1;
  display: flex; align-items: center; gap: 4px;
}
.page-eyebrow {
  font-family: 'Inter', sans-serif; font-size: 11px; font-weight: 500;
  text-transform: uppercase; letter-spacing: 0.1em; color: #9CA3AF; line-height: 1;
}
.page-title {
  font-family: 'Gloock', serif; font-size: 1.8rem; font-weight: 400;
  color: #1E1B4B; margin: 2px 0 0; line-height: 1.2;
}
.btn-create {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important; font-weight: 500 !important;
  box-shadow: 0 4px 14px rgba(99,102,241,0.30) !important;
  border-radius: 8px !important;
}

/* Grille */
.conditions-grid {
  position: relative; z-index: 1;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 12px;
}

.cond-card {
  padding: 16px; border-radius: 12px;
  background: rgba(255,255,255,0.82);
  border: 1px solid rgba(255,255,255,0.60);
  box-shadow: 0 2px 8px rgba(99,102,241,0.05), inset 0 1px 0 rgba(255,255,255,0.80);
  display: flex; flex-direction: column; gap: 10px;
  transition: all 150ms;
}
.cond-card:hover {
  transform: translateY(-2px);
  border-color: rgba(99,102,241,0.20);
  box-shadow: 0 6px 18px rgba(99,102,241,0.09), inset 0 1px 0 rgba(255,255,255,0.90);
}

.cond-icon-wrap {
  width: 52px; height: 52px; border-radius: 14px; border: 1px solid;
  display: flex; align-items: center; justify-content: center;
}

.cond-info {}
.cond-label {
  font-family: 'Gloock', serif; font-size: 15px; color: #1E1B4B; line-height: 1.3;
}
.cond-key {
  font-family: 'JetBrains Mono', monospace; font-size: 11px; color: #9CA3AF; margin-top: 2px;
}

.cond-color-row { display: flex; align-items: center; gap: 8px; }
.color-swatch { width: 16px; height: 16px; border-radius: 4px; border: 1px solid rgba(0,0,0,0.10); flex-shrink: 0; }
.color-hex { font-family: 'JetBrains Mono', monospace; font-size: 11px; color: #6B7280; }

.cond-badges { display: flex; gap: 6px; flex-wrap: wrap; }
.anim-badge, .aura-badge, .no-anim-badge {
  display: inline-flex; align-items: center; gap: 4px;
  font-family: 'Inter', sans-serif; font-size: 11px; font-weight: 500;
  padding: 2px 8px; border-radius: 9999px; border: 1px solid;
}
.anim-badge { background: rgba(99,102,241,0.08); border-color: rgba(99,102,241,0.20); color: #6366F1; }
.aura-badge { background: rgba(167,139,250,0.10); border-color: rgba(167,139,250,0.25); color: #8B5CF6; }
.no-anim-badge { background: rgba(107,114,128,0.08); border-color: rgba(107,114,128,0.15); color: #9CA3AF; }

.cond-actions { display: flex; gap: 2px; margin-top: auto; }

.empty-state {
  display: flex; flex-direction: column; align-items: center; gap: 12px;
  padding: 48px; color: #9CA3AF; font-family: 'Inter', sans-serif; font-size: 14px;
  grid-column: 1 / -1;
}

/* Dialog */
.cond-dialog {
  width: 520px; max-width: 96vw;
  display: flex; flex-direction: column;
  background: rgba(20, 17, 56, 0.88);
  backdrop-filter: blur(24px) saturate(1.5);
  -webkit-backdrop-filter: blur(24px) saturate(1.5);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 20px;
  box-shadow: 0 24px 60px rgba(0,0,0,0.42), 0 0 0 1px rgba(255,255,255,0.06), inset 0 1px 0 rgba(255,255,255,0.08);
  overflow: hidden; color: #EEF2FF;
}
.header-bar { height: 3px; background: linear-gradient(90deg, #6366F1 0%, #A78BFA 55%, #F59E0B 100%); flex-shrink: 0; }
.dialog-header {
  display: flex; align-items: center; gap: 10px; padding: 16px 20px;
  background: rgba(99,102,241,0.08); border-bottom: 1px solid rgba(167,139,250,0.12); flex-shrink: 0;
}
.header-icon {
  width: 30px; height: 30px; border-radius: 8px;
  background: rgba(99,102,241,0.15); border: 1px solid rgba(167,139,250,0.20);
  display: flex; align-items: center; justify-content: center; color: #A78BFA;
}
.header-title { flex: 1; font-family: 'Gloock', serif; font-size: 1rem; color: #EEF2FF; }
.dialog-body {
  flex: 1; overflow-y: auto; padding: 20px; display: flex; flex-direction: column; gap: 14px;
}

.form-row { display: flex; gap: 12px; }
.form-row--icon { align-items: flex-end; }
.form-row--color { align-items: flex-end; }
.form-row--toggle { align-items: center; }

.icon-preview {
  width: 44px; height: 44px; border-radius: 10px; border: 1px solid;
  display: flex; align-items: center; justify-content: center; flex-shrink: 0;
}

.color-picker-native {
  width: 44px; height: 44px; border: none; background: none;
  cursor: pointer; border-radius: 8px; padding: 0; flex-shrink: 0;
}

.dialog-input { flex: 1; }
.dialog-input :deep(.q-field__control) { background: rgba(255,255,255,0.05); border-radius: 8px; }
.dialog-input :deep(.q-field--outlined .q-field__control:before) { border-color: rgba(167,139,250,0.20); border-radius: 8px; }
.dialog-input :deep(.q-field--outlined.q-field--focused .q-field__control:after) { border-color: rgba(99,102,241,0.55); border-radius: 8px; box-shadow: 0 0 0 3px rgba(99,102,241,0.12); }
.dialog-input :deep(.q-field__label) { color: rgba(165,180,252,0.55); font-family: 'Inter', sans-serif; }
.dialog-input :deep(.q-field__native), .dialog-input :deep(.q-field__input) { color: #EEF2FF; font-family: 'Inter', sans-serif; font-size: 14px; }
.dialog-input :deep(.q-select__dropdown-icon) { color: rgba(165,180,252,0.45); }
.dialog-input :deep(.q-field__hint) { color: rgba(165,180,252,0.35); }

.dialog-footer {
  display: flex; align-items: center; justify-content: flex-end; gap: 10px;
  padding: 14px 20px; border-top: 1px solid rgba(167,139,250,0.10); flex-shrink: 0;
}
.btn-cancel {
  background: none; border: none; cursor: pointer;
  font-family: 'Inter', sans-serif; font-size: 13px; color: rgba(165,180,252,0.55);
  padding: 8px 12px; border-radius: 6px; transition: color 150ms, background 150ms;
}
.btn-cancel:hover { color: rgba(165,180,252,0.90); background: rgba(255,255,255,0.05); }
.btn-submit {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important; font-size: 13px !important; font-weight: 600 !important;
  padding: 6px 20px !important; border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99,102,241,0.40) !important;
}
</style>
