<template>
  <div class="admin-panel">
    <!-- Search, refresh, invite; the filters below -->
    <div class="admin-toolbar">
      <q-input
        v-model="search"
        dense outlined dark clearable
        class="seuil-search"
        :placeholder="t('admin.users.searchPlaceholder')"
        :aria-label="t('admin.users.searchPlaceholder')"
      >
        <template #prepend><q-icon name="mdi-magnify" /></template>
      </q-input>
      <q-btn
        flat round
        icon="mdi-refresh"
        :loading="adminStore.loading"
        :aria-label="t('admin.users.refresh')"
        @click="$emit('reload')"
      >
        <q-tooltip>{{ t('admin.users.refresh') }}</q-tooltip>
      </q-btn>
      <div class="admin-toolbar-end">
        <q-btn
          unelevated no-caps
          color="primary"
          icon="mdi-email-plus-outline"
          class="seuil-gleam seuil-head-btn"
          :label="t('admin.accounts.invite')"
          @click="openInvite"
        />
      </div>
    </div>
    <div class="seuil-filters">
      <div class="seuil-pills" role="group" :aria-label="t('admin.users.filterLabel')">
        <button
          v-for="f in filters"
          :key="f.value"
          type="button"
          class="seuil-pill"
          :aria-pressed="filter === f.value"
          @click="filter = f.value"
        >
          {{ f.label }}
          <span class="seuil-count">{{ f.count }}</span>
        </button>
      </div>
    </div>

    <div v-if="state === 'loading' && !adminStore.users.length" class="admin-wait" role="status">
      <q-spinner-dots color="primary" size="40px" />
    </div>
    <div v-else-if="state === 'error'" class="seuil-list-empty" role="alert">
      <p>{{ t('admin.page.loadError') }}</p>
      <q-btn flat no-caps icon="mdi-refresh" :label="t('admin.gameSystems.retry')" @click="$emit('reload')" />
    </div>

    <template v-else>
      <!-- Invitations: accounts on their way -->
      <section v-if="showInvitations" class="admin-block" :aria-labelledby="`${uid}-pending`">
        <h2 :id="`${uid}-pending`" class="admin-block-title">
          {{ filter === 'invitations' ? t('admin.invitations.title') : t('admin.accounts.pending') }}
          <span class="seuil-count">{{ shownInvitations.length }}</span>
        </h2>
        <ul v-if="shownInvitations.length" class="admin-rows">
          <li
            v-for="inv in shownInvitations"
            :key="inv.id"
            class="admin-row inv-row"
            :class="`inv-row--${status(inv)}`"
          >
            <div class="row-avatar inv-avatar" aria-hidden="true">
              <q-icon :name="STATUS_ICON[status(inv)]" size="20px" />
            </div>
            <div class="row-who">
              <div class="row-name">
                <span v-if="inv.email">{{ inv.email }}</span>
                <span v-else class="row-muted">{{ t('admin.invitations.noEmail') }}</span>
              </div>
              <div class="row-sub">{{ t('admin.invitations.createdBy', { name: inv.createdByPseudo, date: formatDateTime(inv.createdAt, locale) }) }}</div>
            </div>
            <div class="row-status">
              <span class="seuil-chip" :class="roleChip(inv.assignedRole)">{{ t(`layout.roles.${inv.assignedRole}`) }}</span>
              <span class="row-state" :class="`row-state--${status(inv)}`">
                <template v-if="status(inv) === 'used'">{{ t('admin.invitations.used') }}</template>
                <template v-else-if="status(inv) === 'expired'">{{ t('admin.invitations.expiredOn', { date: formatDateTime(inv.expiresAt, locale) }) }}</template>
                <template v-else>{{ t('admin.invitations.activeUntil', { date: formatDateTime(inv.expiresAt, locale) }) }}</template>
              </span>
            </div>
            <!-- A used invitation is history: nothing to do with it -->
            <div class="row-actions">
              <template v-if="!inv.used">
                <q-btn
                  v-if="status(inv) === 'active' && inv.token"
                  flat no-caps
                  icon="mdi-content-copy"
                  :label="compact ? undefined : t('admin.invitations.copy')"
                  :round="compact"
                  :aria-label="t('admin.invitations.copy')"
                  @click="copyLink(inv)"
                />
                <q-btn
                  flat no-caps
                  icon="mdi-clock-plus-outline"
                  :label="compact ? undefined : t('admin.accounts.extendShort')"
                  :round="compact"
                  :aria-label="t('admin.invitations.extend')"
                  @click="adminStore.extendInvitation(inv.id)"
                >
                  <q-tooltip>{{ t('admin.invitations.extend') }}</q-tooltip>
                </q-btn>
                <q-btn
                  flat no-caps
                  icon="mdi-close-circle-outline"
                  class="row-danger"
                  :label="compact ? undefined : t('admin.invitations.revoke')"
                  :round="compact"
                  :aria-label="t('admin.accounts.revokeAria', { name: inv.email || t('admin.accounts.noEmailShort') })"
                  @click="confirmRevoke(inv)"
                />
              </template>
            </div>
          </li>
        </ul>
        <div v-else class="seuil-list-empty">
          <p>{{ query ? t('admin.accounts.noInvitationMatch') : t('admin.invitations.emptyAll') }}</p>
        </div>
      </section>

      <!-- Accounts -->
      <section v-if="filter !== 'invitations'" class="admin-block" :aria-labelledby="`${uid}-accounts`">
        <h2 :id="`${uid}-accounts`" class="admin-block-title">
          {{ t('admin.accounts.title') }}
          <span class="seuil-count" aria-live="polite">{{ shownUsers.length }}</span>
        </h2>
        <ul v-if="shownUsers.length" class="admin-rows">
          <AdminAccountRow
            v-for="user in shownUsers"
            :key="user.id"
            :user="user"
            :is-self="user.id === currentUserId"
            :compact="compact"
            @edit="openEdit(user)"
            @toggle-enabled="toggleEnabled(user)"
            @delete="confirmDelete(user)"
          />
        </ul>
        <div v-else class="seuil-list-empty">
          <p>{{ t('admin.users.noMatch') }}</p>
          <q-btn flat no-caps :label="t('admin.accounts.clearFilters')" @click="clearFilters" />
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import { AdminStore } from 'src/stores/admin';
import session from 'src/plugin/localStorage';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';
import { copyText, registerLink } from 'src/utils/invitationLink';
import AdminAccountRow from 'src/components/admin/AdminAccountRow.vue';
import AdminUserDialog from 'src/components/form/user/AdminUserDialog.vue';
import InvitationCreateDialog from 'src/components/form/user/InvitationCreateDialog.vue';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import { ROLES_HIGH_FIRST, formatDateTime, primaryRole, roleChip, roleId, type AccountRole } from 'src/components/admin/adminRoles';
import type { AdminInvitationDto, AdminUserDto } from 'src/interfaces/api/admin/adminDto';

/** Accounts and the invitations on their way, one list (admin page, "Accounts" tab). */
defineProps<{ state: 'loading' | 'ok' | 'error' }>();
defineEmits<{ reload: [] }>();

const $q = useQuasar();
const { t, locale } = useI18n();
const adminStore = AdminStore();
const currentUserId = session.getUser()?.id ?? '';
const uid = `acc-${Math.random().toString(36).slice(2, 8)}`;
// Phones: one column of rows, round icon buttons.
const compact = computed(() => $q.screen.lt.md);

type Filter = 'all' | AccountRole | 'disabled' | 'invitations';
const filter = ref<Filter>('all');
const search = ref<string | null>('');
const query = computed(() => (search.value ?? '').trim().toLowerCase());

// --- Invitations ---
type InvStatus = 'active' | 'expired' | 'used';
const STATUS_ICON: Record<InvStatus, string> = {
  active: 'mdi-email-fast-outline',
  expired: 'mdi-clock-alert-outline',
  used: 'mdi-account-check-outline',
};
const STATUS_ORDER: Record<InvStatus, number> = { active: 0, expired: 1, used: 2 };
function status(inv: AdminInvitationDto): InvStatus {
  if (inv.used) return 'used';
  return inv.isExpired ? 'expired' : 'active';
}
const pending = computed(() => adminStore.invitations.filter((i) => !i.used));

// "All": the pending ones above the accounts. "Invitations": every one, used ones last.
const shownInvitations = computed(() => {
  const list = filter.value === 'invitations' ? adminStore.invitations : pending.value;
  const q = query.value;
  return list
    .filter((i) => !q || (i.email ?? '').toLowerCase().includes(q) || i.createdByPseudo.toLowerCase().includes(q))
    .slice()
    .sort((a, b) => STATUS_ORDER[status(a)] - STATUS_ORDER[status(b)] || b.createdAt.localeCompare(a.createdAt));
});
// Under "All", the block only shows when an invitation matches the search.
const showInvitations = computed(() => filter.value === 'invitations' || (filter.value === 'all' && shownInvitations.value.length > 0));

// --- Accounts ---
const shownUsers = computed(() => {
  let list = adminStore.users;
  if (filter.value === 'disabled') list = list.filter((u) => !u.isEnabled);
  else if (filter.value !== 'all' && filter.value !== 'invitations') list = list.filter((u) => primaryRole(u) === filter.value);
  const q = query.value;
  if (!q) return list;
  return list.filter((u) => [u.pseudo, u.email, u.firstName, u.lastName].some((s) => (s ?? '').toLowerCase().includes(q)));
});

const filters = computed(() => [
  { value: 'all' as Filter, label: t('admin.users.filterAll'), count: adminStore.users.length },
  ...ROLES_HIGH_FIRST.map((r) => ({
    value: r as Filter,
    label: t(`layout.roles.${r}`),
    count: adminStore.users.filter((u) => primaryRole(u) === r).length,
  })),
  { value: 'disabled' as Filter, label: t('admin.users.filterDisabled'), count: adminStore.users.filter((u) => !u.isEnabled).length },
  { value: 'invitations' as Filter, label: t('admin.invitations.title'), count: pending.value.length },
]);

function clearFilters() {
  filter.value = 'all';
  search.value = '';
}

// --- Actions ---
function openInvite() {
  $q.dialog({ component: InvitationCreateDialog }).onOk(() => {
    void adminStore.fetchInvitations();
  });
}

function copyLink(inv: AdminInvitationDto) {
  if (inv.token) void copyText(registerLink(inv.token));
}

function confirmRevoke(inv: AdminInvitationDto) {
  $q.dialog({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('admin.invitations.revokeTitle'),
      message: inv.email ? t('admin.invitations.revokeMsgEmail', { email: inv.email }) : t('admin.invitations.revokeMsg'),
      confirmLabel: t('admin.invitations.revoke'),
    },
  }).onOk(() => { void adminStore.revokeInvitation(inv.id); });
}

function openEdit(user: AdminUserDto) {
  $q.dialog({ component: AdminUserDialog, componentProps: { user, isSelf: user.id === currentUserId } });
}

async function setEnabled(user: AdminUserDto, isEnabled: boolean) {
  try {
    await adminStore.updateUser(user.id, {
      pseudo: user.pseudo,
      firstName: user.firstName ?? '',
      lastName: user.lastName ?? '',
      email: user.email ?? '',
      roleIds: [roleId(primaryRole(user))],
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
  $q.dialog({
    component: ConfirmDeleteDialog,
    componentProps: {
      title: t('admin.users.disableTitle'),
      message: t('admin.users.disableMsg', { name: user.pseudo }),
      confirmLabel: t('admin.users.disable'),
    },
  }).onOk(() => { void setEnabled(user, false); });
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
</script>

<style scoped lang="scss">
@use './admin-panel';
@use './admin-account-rows';
</style>
