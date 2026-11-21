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
        :aria-label="t('admin.backToAdmin')"
        class="q-mr-sm"
      >
        <q-tooltip>{{ t('admin.backToAdmin') }}</q-tooltip>
      </q-btn>
      <div>
        <div class="page-eyebrow">{{ t('admin.home.title') }}</div>
        <h1 class="page-title">{{ t('admin.users.title') }}</h1>
      </div>
    </div>

    <!-- Toolbar -->
    <div class="toolbar">
      <q-input
        v-model="search"
        :placeholder="t('admin.users.searchPlaceholder')"
        :aria-label="t('admin.users.searchPlaceholder')"
        outlined dense
        class="search-input"
        clearable
      >
        <template #prepend>
          <q-icon name="mdi-magnify" color="primary" size="18px" />
        </template>
      </q-input>
      <div class="toolbar-right">
        <span class="users-count" aria-live="polite">{{ t('admin.users.count', filtered.length) }}</span>
        <q-btn
          flat dense round
          icon="mdi-refresh"
          color="primary"
          :loading="adminStore.loading"
          :aria-label="t('admin.users.refresh')"
          @click="adminStore.fetchUsers()"
        >
          <q-tooltip>{{ t('admin.users.refresh') }}</q-tooltip>
        </q-btn>
      </div>
    </div>

    <!-- Filters -->
    <div class="filter-bar" role="group" :aria-label="t('admin.users.filterLabel')">
      <button
        v-for="f in roleFilters"
        :key="f.value"
        type="button"
        class="filter-chip"
        :class="{ 'filter-chip--active': activeFilter === f.value }"
        :aria-pressed="activeFilter === f.value"
        @click="activeFilter = f.value"
      >
        {{ f.label }}
        <span class="filter-chip-count">{{ f.count }}</span>
      </button>
    </div>

    <!-- List -->
    <div class="users-list">
      <q-inner-loading :showing="adminStore.loading && adminStore.users.length === 0">
        <q-spinner-dots size="40px" color="primary" />
      </q-inner-loading>

      <div
        v-for="user in filtered"
        :key="user.id"
        class="user-item"
        :class="{ 'user-item--disabled': !user.isEnabled }"
      >
        <div class="user-avatar" aria-hidden="true" :style="`background: ${avatarColor(user.pseudo)}`">
          {{ initials(user.pseudo) }}
        </div>

        <div class="user-info">
          <div class="user-name">
            {{ user.pseudo }}
            <span v-if="user.id === currentUserId" class="self-badge">{{ t('admin.users.you') }}</span>
          </div>
          <div class="user-details">
            <span v-if="fullName(user)">{{ fullName(user) }} · </span>
            <span v-if="user.email">{{ user.email }}</span>
            <span v-else class="user-no-email">{{ t('admin.users.noEmail') }}</span>
          </div>
          <div class="user-meta">
            <span class="role-badge" :class="`role-badge--${primaryRole(user).toLowerCase()}`">
              {{ t(`layout.roles.${primaryRole(user)}`) }}
            </span>
            <span class="status-badge" :class="user.isEnabled ? 'status-badge--active' : 'status-badge--disabled'">
              {{ user.isEnabled ? t('admin.users.active') : t('admin.users.disabled') }}
            </span>
            <span class="user-lastlogin">
              {{ user.lastLogin ? t('admin.users.lastLogin', { date: formatDateTime(user.lastLogin) }) : t('admin.users.neverLoggedIn') }}
            </span>
          </div>
        </div>

        <div class="user-actions">
          <q-btn
            flat no-caps dense
            color="primary"
            icon="mdi-pencil"
            :label="t('common.tooltipEdit')"
            :aria-label="t('admin.users.editAria', { name: user.pseudo })"
            class="action-edit"
            @click="openEditUser(user)"
          />
          <q-btn
            v-if="user.id !== currentUserId"
            flat round dense
            icon="mdi-dots-vertical"
            color="grey-8"
            :aria-label="t('admin.users.moreActions', { name: user.pseudo })"
          >
            <q-tooltip>{{ t('admin.users.moreActionsShort') }}</q-tooltip>
            <q-menu anchor="bottom right" self="top right">
              <q-list dense class="user-menu">
                <q-item clickable v-close-popup @click="toggleEnabled(user)">
                  <q-item-section avatar>
                    <q-icon :name="user.isEnabled ? 'mdi-account-off-outline' : 'mdi-account-check-outline'" />
                  </q-item-section>
                  <q-item-section>{{ user.isEnabled ? t('admin.users.disable') : t('admin.users.enable') }}</q-item-section>
                </q-item>
                <q-separator />
                <q-item clickable v-close-popup class="text-negative" @click="confirmDelete(user)">
                  <q-item-section avatar>
                    <q-icon name="mdi-delete-outline" />
                  </q-item-section>
                  <q-item-section>{{ t('admin.users.delete.action') }}</q-item-section>
                </q-item>
              </q-list>
            </q-menu>
          </q-btn>
        </div>
      </div>

      <div v-if="!adminStore.loading && filtered.length === 0" class="empty-state">
        <q-icon name="mdi-account-search-outline" size="48px" color="grey-6" />
        <p>{{ t('admin.users.noMatch') }}</p>
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import { AdminStore } from 'src/stores/admin';
import session from 'src/plugin/localStorage';
import notify from 'src/plugin/notify';
import dialog from 'src/plugin/dialog';
import { apiErrorMessage } from 'src/plugin/apiError';
import AdminUserDialog from 'src/components/form/user/AdminUserDialog.vue';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import type { AdminUserDto } from 'src/interfaces/api/admin/adminDto';

const $q = useQuasar();
const { t, locale } = useI18n();
const adminStore = AdminStore();
const currentUserId = session.getUser()?.id ?? '';

// One role per account; an old account with several shows its highest.
const ROLE_ORDER = ['SuperAdmin', 'Admin', 'Player'] as const;
type RoleName = (typeof ROLE_ORDER)[number];
function primaryRole(user: AdminUserDto): RoleName {
  return ROLE_ORDER.find((r) => user.roles.some((ur) => ur.name === r)) ?? 'Player';
}

type FilterValue = 'all' | RoleName | 'disabled';
const activeFilter = ref<FilterValue>('all');
const search = ref<string | null>('');

const roleFilters = computed(() => [
  { value: 'all' as FilterValue, label: t('admin.users.filterAll'), count: adminStore.users.length },
  ...ROLE_ORDER.map((r) => ({
    value: r as FilterValue,
    label: t(`layout.roles.${r}`),
    count: adminStore.users.filter((u) => primaryRole(u) === r).length,
  })),
  { value: 'disabled' as FilterValue, label: t('admin.users.filterDisabled'), count: adminStore.users.filter((u) => !u.isEnabled).length },
]);

const filtered = computed(() => {
  let list = adminStore.users;
  if (activeFilter.value === 'disabled') list = list.filter((u) => !u.isEnabled);
  else if (activeFilter.value !== 'all') list = list.filter((u) => primaryRole(u) === activeFilter.value);
  const q = (search.value ?? '').trim().toLowerCase();
  if (!q) return list;
  return list.filter((u) =>
    [u.pseudo, u.email, u.firstName, u.lastName].some((s) => (s ?? '').toLowerCase().includes(q))
  );
});

function fullName(user: AdminUserDto): string {
  return [user.firstName, user.lastName].filter((s) => s?.trim()).join(' ');
}

function initials(pseudo: string): string {
  return pseudo.slice(0, 2).toUpperCase();
}

const AVATAR_COLORS = [
  '#6366F1', '#8B5CF6', '#DB2777', '#0D9488', '#B45309', '#047857', '#2563EB', '#DC2626',
];
function avatarColor(pseudo: string): string {
  let hash = 0;
  for (const c of pseudo) hash = (hash * 31 + c.charCodeAt(0)) & 0xffffffff;
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length] ?? '#6366F1';
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(locale.value === 'en' ? 'en-GB' : 'fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

function openEditUser(user: AdminUserDto) {
  $q.dialog({ component: AdminUserDialog, componentProps: { user, isSelf: user.id === currentUserId } });
}

async function setEnabled(user: AdminUserDto, isEnabled: boolean) {
  try {
    await adminStore.updateUser(user.id, {
      pseudo: user.pseudo,
      firstName: user.firstName ?? '',
      lastName: user.lastName ?? '',
      email: user.email ?? '',
      roleIds: [user.roles.find((r) => r.name === primaryRole(user))?.id ?? ''],
      isEnabled,
    });
  } catch (error: unknown) {
    notify.errorNotify(apiErrorMessage(error));
  }
}

function toggleEnabled(user: AdminUserDto) {
  if (!user.isEnabled) {
    void setEnabled(user, true);
    return;
  }
  dialog.showDialog(
    t('admin.users.disableTitle'),
    t('admin.users.disableMsg', { name: user.pseudo }),
    t('admin.users.disable'),
    () => setEnabled(user, false),
  );
}

function confirmDelete(user: AdminUserDto) {
  const consequences: string[] = [];
  if (user.ownedWorlds) consequences.push(t('admin.users.delete.worlds', user.ownedWorlds));
  if (user.ownedCampaigns) consequences.push(t('admin.users.delete.campaigns', user.ownedCampaigns));
  if (user.otherPlayersCharacters) consequences.push(t('admin.users.delete.othersCharacters', user.otherPlayersCharacters));
  consequences.push(t('admin.users.delete.personal'));
  $q.dialog({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('admin.users.delete.title'),
      message: t('admin.users.delete.message', { name: user.pseudo }),
      confirmLabel: t('admin.users.delete.confirm'),
      consequences,
      confirmName: user.pseudo,
    },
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
  text-transform: uppercase; letter-spacing: 0.1em; color: #6B7280; line-height: 1;
}
.page-title {
  font-family: 'Gloock', serif; font-size: 1.8rem; font-weight: 400;
  color: #1E1B4B; margin: 2px 0 0; line-height: 1.2;
}

/* Filters */
.filter-bar { position: relative; z-index: 1; display: flex; gap: 8px; flex-wrap: wrap; }
.filter-chip {
  display: flex; align-items: center; gap: 6px;
  padding: 6px 14px; border-radius: 9999px; border: 1px solid rgba(99, 102, 241, 0.20);
  background: rgba(255,255,255,0.70); font-family: 'Inter', sans-serif;
  font-size: 13px; color: #4B5563; cursor: pointer;
  transition: all 150ms;
}
.filter-chip:hover { border-color: rgba(99,102,241,0.40); color: #4F46E5; }
.filter-chip:focus-visible { outline: 2px solid #6366F1; outline-offset: 2px; }
.filter-chip--active {
  background: rgba(99,102,241,0.10); border-color: rgba(99,102,241,0.35); color: #4F46E5; font-weight: 500;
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
.search-input :deep(.q-field__native) { color: #1E1B4B; }
.search-input :deep(.q-field__native::placeholder) { color: #6B7280; opacity: 1; }
.toolbar-right { display: flex; align-items: center; gap: 8px; margin-left: auto; }
.users-count { font-family: 'Inter', sans-serif; font-size: 13px; color: #4B5563; white-space: nowrap; }

/* List */
.users-list {
  position: relative; z-index: 1;
  display: flex; flex-direction: column; gap: 8px;
  min-height: 100px;
}

.user-item {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 14px;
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
.user-item--disabled { background: rgba(243, 244, 246, 0.85); }
.user-item--disabled .user-avatar { filter: grayscale(0.8); opacity: 0.7; }

.user-avatar {
  width: 40px; height: 40px; border-radius: 50%;
  display: flex; align-items: center; justify-content: center;
  font-family: 'Inter', sans-serif; font-size: 14px; font-weight: 600;
  color: #fff; flex-shrink: 0; letter-spacing: 0.05em;
}

.user-info { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.user-name {
  font-family: 'Inter', sans-serif; font-size: 14px; font-weight: 600;
  color: #1E1B4B; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.self-badge {
  margin-left: 6px; font-size: 11px; font-weight: 500; color: #4F46E5;
  background: rgba(99, 102, 241, 0.10); border-radius: 9999px; padding: 1px 8px;
}
.user-details {
  font-family: 'Inter', sans-serif; font-size: 12px; color: #4B5563;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.user-no-email { font-style: italic; color: #6B7280; }

.user-meta {
  display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-top: 4px;
}

.role-badge, .status-badge {
  font-family: 'Inter', sans-serif; font-size: 11px; font-weight: 500;
  padding: 2px 8px; border-radius: 9999px; border: 1px solid;
}
.role-badge--superadmin {
  background: rgba(99, 102, 241, 0.10); border-color: rgba(99, 102, 241, 0.25); color: #4F46E5;
}
.role-badge--admin {
  background: rgba(245, 158, 11, 0.10); border-color: rgba(245, 158, 11, 0.30); color: #92400E;
}
.role-badge--player {
  background: rgba(107, 114, 128, 0.10); border-color: rgba(107, 114, 128, 0.20); color: #4B5563;
}
.status-badge--active {
  background: rgba(16, 185, 129, 0.10); border-color: rgba(16, 185, 129, 0.25); color: #047857;
}
.status-badge--disabled {
  background: rgba(239, 68, 68, 0.08); border-color: rgba(239, 68, 68, 0.25); color: #B91C1C;
}

.user-lastlogin {
  font-family: 'Inter', sans-serif; font-size: 12px; color: #4B5563; margin-left: 4px;
}

.user-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
.action-edit { padding: 4px 10px; }
.user-menu { min-width: 200px; }

.empty-state {
  display: flex; flex-direction: column; align-items: center; gap: 8px;
  padding: 48px; color: #4B5563; font-family: 'Inter', sans-serif; font-size: 14px;
}

@media (max-width: 599px) {
  .users-page { padding: 12px; gap: 14px; }
  .toolbar { flex-wrap: wrap; }
  .search-input { max-width: none; flex-basis: 100%; }
  .user-item { gap: 10px; padding: 12px; align-items: start; }
  .user-actions { gap: 2px; }
  .user-lastlogin { margin-left: 0; flex-basis: 100%; }
}
</style>
