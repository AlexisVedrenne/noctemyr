<template>
  <q-page class="invitations-page">
    <div class="page-orb page-orb--a" />

    <!-- Back + header -->
    <div class="page-header">
      <q-btn flat dense round icon="mdi-arrow-left" color="primary" :to="{ name: 'admin' }" class="q-mr-sm" />
      <div>
        <div class="page-eyebrow">Administration</div>
        <h1 class="page-title">Invitations</h1>
      </div>
      <q-btn
        unelevated no-caps
        icon="mdi-plus"
        label="Nouvelle invitation"
        class="btn-create q-ml-auto"
        @click="openCreate"
      />
    </div>

    <!-- Filtres statut -->
    <div class="filter-bar">
      <button
        v-for="f in filters"
        :key="f.value"
        class="filter-chip"
        :class="{ 'filter-chip--active': activeFilter === f.value }"
        @click="activeFilter = f.value"
      >
        {{ f.label }}
        <span class="filter-chip-count">{{ f.count }}</span>
      </button>
    </div>

    <!-- Grille -->
    <q-inner-loading :showing="adminStore.loading && adminStore.invitations.length === 0">
      <q-spinner-dots size="40px" color="primary" />
    </q-inner-loading>

    <div class="invitations-grid">
      <div
        v-for="inv in filteredInvitations"
        :key="inv.id"
        class="inv-card"
        :class="statusClass(inv)"
      >
        <!-- Status indicator -->
        <div class="inv-status-dot" />

        <!-- Email / sans email -->
        <div class="inv-email">
          <q-icon name="mdi-email-outline" size="14px" class="q-mr-xs" />
          {{ inv.email ?? 'Sans email' }}
        </div>

        <!-- Role badge -->
        <span class="role-badge" :class="`role-badge--${inv.assignedRole.toLowerCase()}`">
          {{ inv.assignedRole }}
        </span>

        <!-- Statut lisible -->
        <div class="inv-status-label">
          <template v-if="inv.used">
            <q-icon name="mdi-check-circle-outline" size="14px" />
            Utilisée
          </template>
          <template v-else-if="inv.isExpired">
            <q-icon name="mdi-clock-alert-outline" size="14px" />
            Expirée
          </template>
          <template v-else>
            <q-icon name="mdi-circle-small" size="20px" />
            Active jusqu'au {{ formatDate(inv.expiresAt) }}
          </template>
        </div>

        <!-- Créée par -->
        <div class="inv-meta">par {{ inv.createdByPseudo }}</div>

        <!-- Actions -->
        <div class="inv-actions">
          <q-btn
            flat round dense
            icon="mdi-content-copy"
            size="sm"
            :disable="inv.used || inv.isExpired"
            @click="copyLink(inv)"
          >
            <q-tooltip>Copier le lien</q-tooltip>
          </q-btn>
          <q-btn
            v-if="inv.isExpired && !inv.used"
            flat round dense
            icon="mdi-clock-plus-outline"
            color="primary"
            size="sm"
            @click="extendInvitation(inv)"
          >
            <q-tooltip>Prolonger de 7 jours</q-tooltip>
          </q-btn>
          <q-btn
            flat round dense
            icon="mdi-cancel"
            color="negative"
            size="sm"
            :disable="inv.used || inv.isExpired"
            @click="confirmRevoke(inv)"
          >
            <q-tooltip>Révoquer</q-tooltip>
          </q-btn>
        </div>
      </div>

      <div v-if="!adminStore.loading && filteredInvitations.length === 0" class="empty-state">
        <q-icon name="mdi-email-off-outline" size="48px" color="grey-5" />
        <p>Aucune invitation {{ activeFilter !== 'all' ? 'dans cette catégorie' : '' }}</p>
      </div>
    </div>

    <!-- Dialog créer invitation -->
    <q-dialog v-model="createDialog" persistent>
      <div class="create-dialog">
        <div class="header-bar" />
        <div class="dialog-header">
          <div class="header-icon"><q-icon name="mdi-email-fast-outline" size="16px" /></div>
          <div class="header-title">Nouvelle invitation</div>
          <q-btn flat round dense icon="mdi-close" size="sm" color="grey-4" v-close-popup />
        </div>
        <div class="dialog-body">
          <q-input
            v-model="form.email"
            label="Email (optionnel)"
            outlined dense dark color="primary"
            class="dialog-input"
          >
            <template #prepend>
              <q-icon name="mdi-email-outline" color="primary" size="18px" />
            </template>
          </q-input>
          <q-select
            v-model="form.role"
            :options="['Player', 'Admin', 'SuperAdmin']"
            label="Rôle assigné"
            outlined dense dark color="primary"
            class="dialog-input"
          >
            <template #prepend>
              <q-icon name="mdi-shield-account-outline" color="primary" size="18px" />
            </template>
          </q-select>
        </div>
        <div class="dialog-footer">
          <button class="btn-cancel" @click="createDialog = false">Annuler</button>
          <q-btn
            unelevated no-caps
            label="Créer et copier"
            class="btn-submit"
            :loading="creating"
            @click="createInvitation"
          />
        </div>
      </div>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useQuasar } from 'quasar';
import { AdminStore } from 'src/stores/admin';
import { api } from 'src/boot/axios';
import notify from 'src/plugin/notify';
import type { AdminInvitationDto } from 'src/interfaces/api/admin/adminDto';

const $q = useQuasar();
const adminStore = AdminStore();

type FilterValue = 'all' | 'active' | 'used' | 'expired';
const activeFilter = ref<FilterValue>('all');

const filters = computed(() => [
  { value: 'all' as FilterValue, label: 'Toutes', count: adminStore.invitations.length },
  { value: 'active' as FilterValue, label: 'Actives', count: adminStore.invitations.filter((i) => !i.used && !i.isExpired).length },
  { value: 'used' as FilterValue, label: 'Utilisées', count: adminStore.invitations.filter((i) => i.used).length },
  { value: 'expired' as FilterValue, label: 'Expirées', count: adminStore.invitations.filter((i) => i.isExpired && !i.used).length },
]);

const filteredInvitations = computed(() => {
  switch (activeFilter.value) {
    case 'active': return adminStore.invitations.filter((i) => !i.used && !i.isExpired);
    case 'used': return adminStore.invitations.filter((i) => i.used);
    case 'expired': return adminStore.invitations.filter((i) => i.isExpired && !i.used);
    default: return adminStore.invitations;
  }
});

function statusClass(inv: AdminInvitationDto): string {
  if (inv.used) return 'inv-card--used';
  if (inv.isExpired) return 'inv-card--expired';
  return 'inv-card--active';
}

function formatDate(iso: string): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

async function extendInvitation(inv: AdminInvitationDto) {
  await adminStore.extendInvitation(inv.id);
}

async function copyLink(inv: AdminInvitationDto) {
  const link = `${window.location.origin}/#/register?token=${inv.id}`;
  await navigator.clipboard.writeText(link);
  notify.doneNotify('Lien copié dans le presse-papier.');
}

function confirmRevoke(inv: AdminInvitationDto) {
  $q.dialog({
    title: 'Révoquer l\'invitation',
    message: `Supprimer cette invitation${inv.email ? ` pour ${inv.email}` : ''} ?`,
    cancel: { flat: true, label: 'Annuler', color: 'grey' },
    ok: { unelevated: true, label: 'Révoquer', color: 'negative' },
    persistent: true,
  }).onOk(() => { void adminStore.revokeInvitation(inv.id); });
}

// --- Create ---
const createDialog = ref(false);
const creating = ref(false);
const form = ref({ email: '', role: 'Player' });

function openCreate() {
  form.value = { email: '', role: 'Player' };
  createDialog.value = true;
}

async function createInvitation() {
  creating.value = true;
  try {
    const { data } = await api.post('auth/invitation', {
      email: form.value.email || null,
      assignedRole: form.value.role,
    });
    await navigator.clipboard.writeText(data.link);
    notify.doneNotify('Invitation créée. Lien copié.');
    createDialog.value = false;
    await adminStore.fetchInvitations();
  } catch {
    notify.errorNotify('Erreur lors de la création de l\'invitation.');
  } finally {
    creating.value = false;
  }
}

onMounted(async () => { await adminStore.fetchInvitations(); });
</script>

<style scoped>
.invitations-page {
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
  background: radial-gradient(ellipse, rgba(167, 139, 250, 0.07) 0%, transparent 70%);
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

/* Filtres */
.filter-bar { position: relative; z-index: 1; display: flex; gap: 8px; flex-wrap: wrap; }
.filter-chip {
  display: flex; align-items: center; gap: 6px;
  padding: 6px 14px; border-radius: 9999px; border: 1px solid rgba(99, 102, 241, 0.20);
  background: rgba(255,255,255,0.70); font-family: 'Inter', sans-serif;
  font-size: 13px; color: #6B7280; cursor: pointer;
  transition: all 150ms;
}
.filter-chip:hover { border-color: rgba(99,102,241,0.40); color: #6366F1; }
.filter-chip--active {
  background: rgba(99,102,241,0.10); border-color: rgba(99,102,241,0.35); color: #6366F1; font-weight: 500;
}
.filter-chip-count {
  background: rgba(99,102,241,0.12); border-radius: 9999px;
  padding: 1px 6px; font-size: 11px;
}

/* Grille invitations */
.invitations-grid {
  position: relative; z-index: 1;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 12px;
}

.inv-card {
  padding: 16px; border-radius: 12px;
  background: rgba(255,255,255,0.82);
  border: 1px solid rgba(255,255,255,0.60);
  box-shadow: 0 2px 8px rgba(99,102,241,0.05), inset 0 1px 0 rgba(255,255,255,0.80);
  display: flex; flex-direction: column; gap: 8px;
  position: relative; transition: all 150ms;
}
.inv-card:hover {
  border-color: rgba(99,102,241,0.20);
  box-shadow: 0 4px 14px rgba(99,102,241,0.09), inset 0 1px 0 rgba(255,255,255,0.90);
}

/* Couleur bordure gauche selon statut */
.inv-card--active { border-left: 3px solid #10B981; }
.inv-card--used { border-left: 3px solid #9CA3AF; opacity: 0.75; }
.inv-card--expired { border-left: 3px solid #EF4444; opacity: 0.75; }

.inv-status-dot {
  position: absolute; top: 14px; right: 14px;
  width: 8px; height: 8px; border-radius: 50%;
}
.inv-card--active .inv-status-dot { background: #10B981; box-shadow: 0 0 0 3px rgba(16,185,129,0.20); }
.inv-card--used .inv-status-dot { background: #9CA3AF; }
.inv-card--expired .inv-status-dot { background: #EF4444; }

.inv-email {
  font-family: 'Inter', sans-serif; font-size: 13px; font-weight: 500; color: #1E1B4B;
  display: flex; align-items: center;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}

.role-badge {
  font-family: 'Inter', sans-serif; font-size: 11px; font-weight: 500;
  padding: 2px 8px; border-radius: 9999px; border: 1px solid;
  display: inline-flex; align-items: center; width: fit-content;
}
.role-badge--superadmin { background: rgba(99,102,241,0.10); border-color: rgba(99,102,241,0.25); color: #6366F1; }
.role-badge--admin { background: rgba(245,158,11,0.10); border-color: rgba(245,158,11,0.25); color: #D97706; }
.role-badge--player { background: rgba(107,114,128,0.10); border-color: rgba(107,114,128,0.20); color: #6B7280; }

.inv-status-label {
  display: flex; align-items: center; gap: 4px;
  font-family: 'Inter', sans-serif; font-size: 12px; color: #6B7280;
}
.inv-card--active .inv-status-label { color: #059669; }
.inv-card--expired .inv-status-label { color: #EF4444; }

.inv-meta { font-family: 'Inter', sans-serif; font-size: 11px; color: #9CA3AF; }
.inv-actions { display: flex; gap: 2px; margin-top: 4px; }

.empty-state {
  display: flex; flex-direction: column; align-items: center; gap: 8px;
  padding: 48px; color: #9CA3AF; font-family: 'Inter', sans-serif; font-size: 14px;
  grid-column: 1 / -1;
}

/* Dialog */
.create-dialog {
  width: 440px; max-width: 96vw;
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
  flex: 1; padding: 20px; display: flex; flex-direction: column; gap: 14px;
}
.dialog-input :deep(.q-field__control) { background: rgba(255,255,255,0.05); border-radius: 8px; }
.dialog-input :deep(.q-field--outlined .q-field__control:before) { border-color: rgba(167,139,250,0.20); border-radius: 8px; }
.dialog-input :deep(.q-field--outlined.q-field--focused .q-field__control:after) { border-color: rgba(99,102,241,0.55); border-radius: 8px; box-shadow: 0 0 0 3px rgba(99,102,241,0.12); }
.dialog-input :deep(.q-field__label) { color: rgba(165,180,252,0.55); font-family: 'Inter', sans-serif; }
.dialog-input :deep(.q-field__native), .dialog-input :deep(.q-field__input) { color: #EEF2FF; font-family: 'Inter', sans-serif; font-size: 14px; }
.dialog-input :deep(.q-select__dropdown-icon) { color: rgba(165,180,252,0.45); }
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
