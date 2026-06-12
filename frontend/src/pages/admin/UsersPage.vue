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

    <!-- Filtres -->
    <div class="filter-bar">
      <button
        v-for="f in roleFilters"
        :key="f.value"
        class="filter-chip"
        :class="{ 'filter-chip--active': activeFilter === f.value }"
        @click="activeFilter = f.value"
      >
        {{ f.label }}
        <span class="filter-chip-count">{{ f.count }}</span>
      </button>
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
            <q-tooltip>Modifier</q-tooltip>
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
  </q-page>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useQuasar } from 'quasar';
import { AdminStore } from 'src/stores/admin';
import session from 'src/plugin/localStorage';
import AdminUserDialog from 'src/components/form/user/AdminUserDialog.vue';
import type { AdminUserDto } from 'src/interfaces/api/admin/adminDto';

const $q = useQuasar();
const adminStore = AdminStore();
const currentUserId = session.getUser()?.id ?? '';

type FilterValue = 'all' | 'superadmin' | 'admin' | 'player' | 'disabled';
const activeFilter = ref<FilterValue>('all');
const search = ref('');

const roleFilters = computed(() => [
  { value: 'all' as FilterValue, label: 'Tous', count: adminStore.users.length },
  { value: 'superadmin' as FilterValue, label: 'SuperAdmin', count: adminStore.users.filter((u) => u.roles.some((r) => r.name === 'SuperAdmin')).length },
  { value: 'admin' as FilterValue, label: 'Admin', count: adminStore.users.filter((u) => u.roles.some((r) => r.name === 'Admin')).length },
  { value: 'player' as FilterValue, label: 'Player', count: adminStore.users.filter((u) => u.roles.some((r) => r.name === 'Player')).length },
  { value: 'disabled' as FilterValue, label: 'Désactivés', count: adminStore.users.filter((u) => !u.isEnabled).length },
]);

const filtered = computed(() => {
  let list = adminStore.users;
  switch (activeFilter.value) {
    case 'superadmin': list = list.filter((u) => u.roles.some((r) => r.name === 'SuperAdmin')); break;
    case 'admin': list = list.filter((u) => u.roles.some((r) => r.name === 'Admin')); break;
    case 'player': list = list.filter((u) => u.roles.some((r) => r.name === 'Player')); break;
    case 'disabled': list = list.filter((u) => !u.isEnabled); break;
  }
  const q = search.value.toLowerCase();
  if (!q) return list;
  return list.filter((u) => u.pseudo.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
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

function openEditUser(user: AdminUserDto) {
  $q.dialog({ component: AdminUserDialog, componentProps: { user } });
}

async function toggleEnabled(user: AdminUserDto) {
  await adminStore.updateUser(user.id, {
    pseudo: user.pseudo,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    roleIds: user.roles.map((r) => r.id),
    isEnabled: !user.isEnabled,
  });
}

function confirmDelete(user: AdminUserDto) {
  $q.dialog({
    title: 'Supprimer l\'utilisateur',
    message: `Supprimer définitivement le compte de "${user.pseudo}" ? Ses univers, campagnes et personnages seront supprimés de façon irréversible.`,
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
</style>
