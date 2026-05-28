<template>
  <q-page class="users-page">
    <div class="page-orb page-orb--a" />

    <!-- Back + header -->
    <div class="page-header">
      <q-btn
        flat dense round
        icon="mdi-arrow-left"
        color="primary"
        :to="{ name: 'admin' }"
        class="q-mr-sm"
      />
      <div>
        <div class="page-eyebrow">Administration</div>
        <h1 class="page-title">Utilisateurs</h1>
      </div>
    </div>

    <!-- Toolbar -->
    <div class="toolbar">
      <q-input
        v-model="search"
        placeholder="Rechercher un utilisateur..."
        outlined dense
        class="search-input"
        clearable
      >
        <template #prepend>
          <q-icon name="mdi-magnify" color="primary" size="18px" />
        </template>
      </q-input>
      <div class="toolbar-right">
        <span class="users-count">{{ filtered.length }} utilisateur{{ filtered.length > 1 ? 's' : '' }}</span>
        <q-btn
          flat dense round
          icon="mdi-refresh"
          color="primary"
          :loading="adminStore.loading"
          @click="adminStore.fetchUsers()"
        >
          <q-tooltip>Actualiser</q-tooltip>
        </q-btn>
      </div>
    </div>

    <!-- Liste -->
    <div class="users-list">
      <q-inner-loading :showing="adminStore.loading && adminStore.users.length === 0">
        <q-spinner-dots size="40px" color="primary" />
      </q-inner-loading>

      <div
        v-for="user in filtered"
        :key="user.id"
        class="user-item"
      >
        <!-- Avatar initiales -->
        <div class="user-avatar" :style="`background: ${avatarColor(user.pseudo)}`">
          {{ initials(user.pseudo) }}
        </div>

        <!-- Infos -->
        <div class="user-info">
          <div class="user-name">{{ user.pseudo }}</div>
          <div class="user-email">{{ user.email }}</div>
        </div>

        <!-- Badges rôles + statut -->
        <div class="user-badges">
          <span
            v-for="role in user.roles"
            :key="role.id"
            class="role-badge"
            :class="`role-badge--${role.name.toLowerCase()}`"
          >{{ role.name }}</span>
          <span class="status-badge" :class="user.isEnabled ? 'status-badge--active' : 'status-badge--disabled'">
            {{ user.isEnabled ? 'Actif' : 'Désactivé' }}
          </span>
        </div>

        <!-- Dernière connexion -->
        <div class="user-lastlogin">{{ formatDate(user.lastLogin) }}</div>

        <!-- Actions -->
        <div class="user-actions">
          <q-btn flat round dense icon="mdi-pencil" color="primary" size="sm" @click="openEditUser(user)">
            <q-tooltip>Modifier les rôles</q-tooltip>
          </q-btn>
          <q-btn
            flat round dense
            :icon="user.isEnabled ? 'mdi-account-off-outline' : 'mdi-account-check-outline'"
            :color="user.isEnabled ? 'warning' : 'positive'"
            size="sm"
            @click="toggleEnabled(user)"
          >
            <q-tooltip>{{ user.isEnabled ? 'Désactiver' : 'Activer' }}</q-tooltip>
          </q-btn>
          <q-btn
            flat round dense
            icon="mdi-delete-outline"
            color="negative"
            size="sm"
            :disable="user.id === currentUserId"
            @click="confirmDelete(user)"
          >
            <q-tooltip>Supprimer</q-tooltip>
          </q-btn>
        </div>
      </div>

      <div v-if="!adminStore.loading && filtered.length === 0" class="empty-state">
        <q-icon name="mdi-account-off-outline" size="48px" color="grey-5" />
        <p>Aucun utilisateur trouvé</p>
      </div>
    </div>

    <!-- Dialog édition utilisateur -->
    <q-dialog v-model="editDialog" persistent>
      <div class="edit-dialog">
        <div class="header-bar" />
        <div class="dialog-header">
          <div class="header-icon"><q-icon name="mdi-account-edit-outline" size="16px" /></div>
          <div class="header-title">Modifier {{ editingUser?.pseudo }}</div>
          <q-btn flat round dense icon="mdi-close" size="sm" color="grey-4" v-close-popup />
        </div>
        <div class="dialog-body">
          <div class="field-label">Rôles</div>
          <div class="roles-checkboxes">
            <q-checkbox
              v-for="role in availableRoles"
              :key="role.id"
              v-model="selectedRoleIds"
              :val="role.id"
              :label="role.name"
              color="primary"
              dark
            />
          </div>
          <q-separator dark class="q-my-sm" />
          <q-toggle v-model="editingEnabled" label="Compte actif" color="primary" dark />
        </div>
        <div class="dialog-footer">
          <button class="btn-cancel" @click="editDialog = false">Annuler</button>
          <q-btn
            unelevated no-caps
            label="Enregistrer"
            class="btn-submit"
            :loading="saving"
            @click="saveUser"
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
import session from 'src/plugin/localStorage';
import type { AdminUserDto } from 'src/interfaces/api/admin/adminDto';
import type { RoleDto } from 'src/interfaces/api/user/roleDto';

const $q = useQuasar();
const adminStore = AdminStore();
const currentUserId = session.getUser()?.id ?? '';

const search = ref('');

const filtered = computed(() => {
  const q = search.value.toLowerCase();
  if (!q) return adminStore.users;
  return adminStore.users.filter(
    (u) => u.pseudo.toLowerCase().includes(q) || u.email.toLowerCase().includes(q),
  );
});

function initials(pseudo: string): string {
  return pseudo.slice(0, 2).toUpperCase();
}

const AVATAR_COLORS = [
  '#6366F1', '#8B5CF6', '#EC4899', '#14B8A6', '#F59E0B', '#10B981', '#3B82F6', '#EF4444',
];
function avatarColor(pseudo: string): string {
  let hash = 0;
  for (const c of pseudo) hash = (hash * 31 + c.charCodeAt(0)) & 0xffffffff;
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length] ?? '#6366F1';
}

function formatDate(iso: string): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
  });
}

// --- Edit dialog ---
const editDialog = ref(false);
const editingUser = ref<AdminUserDto | null>(null);
const selectedRoleIds = ref<string[]>([]);
const editingEnabled = ref(true);
const saving = ref(false);
const availableRoles = ref<RoleDto[]>([]);

async function loadRoles() {
  try {
    const { data } = await api.get('role/all');
    availableRoles.value = data as RoleDto[];
  } catch {
    availableRoles.value = [
      { id: 'player', name: 'Player' },
      { id: 'admin', name: 'Admin' },
      { id: 'superadmin', name: 'SuperAdmin' },
    ];
  }
}

function openEditUser(user: AdminUserDto) {
  editingUser.value = user;
  selectedRoleIds.value = user.roles.map((r) => r.id);
  editingEnabled.value = user.isEnabled;
  void loadRoles();
  editDialog.value = true;
}

async function saveUser() {
  if (!editingUser.value) return;
  saving.value = true;
  await adminStore.updateUser(editingUser.value.id, {
    roleIds: selectedRoleIds.value,
    isEnabled: editingEnabled.value,
  });
  saving.value = false;
  editDialog.value = false;
}

async function toggleEnabled(user: AdminUserDto) {
  await adminStore.updateUser(user.id, {
    roleIds: user.roles.map((r) => r.id),
    isEnabled: !user.isEnabled,
  });
}

function confirmDelete(user: AdminUserDto) {
  $q.dialog({
    title: 'Supprimer l\'utilisateur',
    message: `Supprimer définitivement le compte de "${user.pseudo}" ?`,
    cancel: { flat: true, label: 'Annuler', color: 'grey' },
    ok: { unelevated: true, label: 'Supprimer', color: 'negative' },
    persistent: true,
  }).onOk(() => { void adminStore.deleteUser(user.id); });
}

onMounted(async () => { await adminStore.fetchUsers(); });
</script>

<style scoped>
.users-page {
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
  background: radial-gradient(ellipse, rgba(99, 102, 241, 0.07) 0%, transparent 70%);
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

.toolbar {
  position: relative; z-index: 1;
  display: flex; align-items: center; gap: 12px;
}
.search-input { flex: 1; max-width: 340px; }
.search-input :deep(.q-field__control) { background: rgba(255,255,255,0.85); border-radius: 8px; }
.toolbar-right { display: flex; align-items: center; gap: 8px; margin-left: auto; }
.users-count { font-family: 'Inter', sans-serif; font-size: 13px; color: #9CA3AF; }

/* Liste */
.users-list {
  position: relative; z-index: 1;
  display: flex; flex-direction: column; gap: 8px;
  min-height: 100px;
}

.user-item {
  display: flex; align-items: center; gap: 14px;
  padding: 14px 16px;
  background: rgba(255, 255, 255, 0.82);
  border: 1px solid rgba(255, 255, 255, 0.60);
  box-shadow: 0 2px 8px rgba(99, 102, 241, 0.05), inset 0 1px 0 rgba(255,255,255,0.80);
  border-radius: 12px;
  transition: all 150ms;
}
.user-item:hover {
  border-color: rgba(99, 102, 241, 0.20);
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.09), inset 0 1px 0 rgba(255,255,255,0.90);
}

.user-avatar {
  width: 40px; height: 40px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-family: 'Inter', sans-serif; font-size: 14px; font-weight: 600;
  color: #fff; flex-shrink: 0; letter-spacing: 0.05em;
}

.user-info { flex: 1; min-width: 0; }
.user-name {
  font-family: 'Inter', sans-serif; font-size: 14px; font-weight: 500;
  color: #1E1B4B; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.user-email {
  font-family: 'Inter', sans-serif; font-size: 12px; color: #9CA3AF;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}

.user-badges { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; flex-shrink: 0; }

.role-badge {
  font-family: 'Inter', sans-serif; font-size: 11px; font-weight: 500;
  padding: 2px 8px; border-radius: 9999px; border: 1px solid;
}
.role-badge--superadmin {
  background: rgba(99, 102, 241, 0.10); border-color: rgba(99, 102, 241, 0.25); color: #6366F1;
}
.role-badge--admin {
  background: rgba(245, 158, 11, 0.10); border-color: rgba(245, 158, 11, 0.25); color: #D97706;
}
.role-badge--player {
  background: rgba(107, 114, 128, 0.10); border-color: rgba(107, 114, 128, 0.20); color: #6B7280;
}

.status-badge {
  font-family: 'Inter', sans-serif; font-size: 11px; font-weight: 500;
  padding: 2px 8px; border-radius: 9999px; border: 1px solid;
}
.status-badge--active {
  background: rgba(16, 185, 129, 0.10); border-color: rgba(16, 185, 129, 0.25); color: #059669;
}
.status-badge--disabled {
  background: rgba(107, 114, 128, 0.10); border-color: rgba(107, 114, 128, 0.20); color: #9CA3AF;
}

.user-lastlogin {
  font-family: 'Inter', sans-serif; font-size: 12px; color: #9CA3AF;
  flex-shrink: 0; min-width: 80px; text-align: right;
}
.user-actions { display: flex; gap: 2px; flex-shrink: 0; }

.empty-state {
  display: flex; flex-direction: column; align-items: center; gap: 8px;
  padding: 48px; color: #9CA3AF; font-family: 'Inter', sans-serif; font-size: 14px;
}

/* Dialog */
.edit-dialog {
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
  background: rgba(99, 102, 241, 0.08); border-bottom: 1px solid rgba(167, 139, 250, 0.12); flex-shrink: 0;
}
.header-icon {
  width: 30px; height: 30px; border-radius: 8px;
  background: rgba(99, 102, 241, 0.15); border: 1px solid rgba(167, 139, 250, 0.20);
  display: flex; align-items: center; justify-content: center; color: #A78BFA;
}
.header-title { flex: 1; font-family: 'Gloock', serif; font-size: 1rem; color: #EEF2FF; }
.dialog-body {
  flex: 1; padding: 20px; display: flex; flex-direction: column; gap: 12px;
}
.field-label {
  font-family: 'Inter', sans-serif; font-size: 12px; font-weight: 500;
  text-transform: uppercase; letter-spacing: 0.08em; color: rgba(165,180,252,0.55);
}
.roles-checkboxes { display: flex; gap: 16px; flex-wrap: wrap; }
.dialog-footer {
  display: flex; align-items: center; justify-content: flex-end; gap: 10px;
  padding: 14px 20px; border-top: 1px solid rgba(167, 139, 250, 0.10); flex-shrink: 0;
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
.btn-submit:hover:not([disabled]) { box-shadow: 0 6px 18px rgba(99,102,241,0.55) !important; transform: translateY(-1px); }
</style>
