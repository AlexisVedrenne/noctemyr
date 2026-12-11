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
          <li
            v-for="user in shownUsers"
            :key="user.id"
            class="admin-row user-row"
            :class="{ 'user-row--off': !user.isEnabled }"
          >
            <div class="row-avatar" aria-hidden="true" :style="{ '--avatar': avatarColor(user.pseudo) }">
              {{ user.pseudo.slice(0, 2).toUpperCase() }}
            </div>
            <div class="row-who">
              <div class="row-name">
                {{ user.pseudo }}
                <span v-if="user.id === currentUserId" class="row-you">{{ t('admin.users.you') }}</span>
              </div>
              <div class="row-sub">
                <span v-if="fullName(user)">{{ fullName(user) }}</span>
                <span v-if="compact" class="row-mail-inline">{{ user.email || t('admin.users.noEmail') }}</span>
              </div>
            </div>
            <div v-if="!compact" class="row-mail" :class="{ 'row-muted': !user.email }">
              {{ user.email || t('admin.users.noEmail') }}
            </div>
            <div class="row-status">
              <span class="seuil-chip" :class="roleChip(primaryRole(user))">{{ t(`layout.roles.${primaryRole(user)}`) }}</span>
              <span v-if="!user.isEnabled" class="seuil-chip seuil-chip--ended">{{ t('admin.users.disabled') }}</span>
              <span class="row-state">
                {{ user.lastLogin ? t('admin.users.lastLogin', { date: formatDateTime(user.lastLogin, locale) }) : t('admin.users.neverLoggedIn') }}
              </span>
            </div>
            <div class="row-actions">
              <q-btn
                flat no-caps
                icon="mdi-pencil-outline"
                :label="compact ? undefined : t('common.tooltipEdit')"
                :round="compact"
                :aria-label="t('admin.users.editAria', { name: user.pseudo })"
                @click="openEdit(user)"
              />
              <q-btn
                v-if="user.id !== currentUserId"
                flat round
                icon="mdi-dots-vertical"
                :aria-label="t('admin.users.moreActions', { name: user.pseudo })"
              >
                <q-tooltip>{{ t('admin.users.moreActionsShort') }}</q-tooltip>
                <q-menu anchor="bottom right" self="top right">
                  <q-list dense>
                    <q-item clickable v-close-popup @click="toggleEnabled(user)">
                      <q-item-section avatar>
                        <q-icon :name="user.isEnabled ? 'mdi-account-off-outline' : 'mdi-account-check-outline'" />
                      </q-item-section>
                      <q-item-section>{{ user.isEnabled ? t('admin.users.disable') : t('admin.users.enable') }}</q-item-section>
                    </q-item>
                    <q-separator />
                    <q-item clickable v-close-popup class="text-negative" @click="confirmDelete(user)">
                      <q-item-section avatar><q-icon name="mdi-delete-outline" /></q-item-section>
                      <q-item-section>{{ t('admin.users.delete.action') }}</q-item-section>
                    </q-item>
                  </q-list>
                </q-menu>
              </q-btn>
            </div>
          </li>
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

function fullName(user: AdminUserDto): string {
  return [user.firstName, user.lastName].filter((s) => s?.trim()).join(' ');
}

// Ring colour from the pseudo: stable, readable on the night background.
const AVATAR_COLORS = ['#FDC800', '#93B8F5', '#4ADE80', '#F472B6', '#FB923C', '#C4B5FD', '#2DD4BF', '#FCA5A5'];
function avatarColor(pseudo: string): string {
  let hash = 0;
  for (const c of pseudo) hash = (hash * 31 + c.charCodeAt(0)) & 0xffffffff;
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length] ?? '#FDC800';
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

.user-row, .inv-row {
  grid-template-columns: 44px minmax(0, 1.2fr) minmax(0, 1.3fr) minmax(0, 1.4fr) auto;
  grid-template-areas: 'avatar who mail status actions';
}
.inv-row { grid-template-areas: 'avatar who who status actions'; }

.row-avatar {
  grid-area: avatar; width: 44px; height: 44px; border-radius: 50%;
  display: grid; place-items: center;
  border: 2px solid var(--avatar, var(--gold)); color: var(--avatar, var(--gold)); background: var(--night-0);
  font-family: var(--font-mono); font-size: 0.875rem;
}
.inv-avatar { --avatar: var(--ink-muted); border-style: dashed; }
.inv-row--active .inv-avatar { --avatar: var(--gold); }
.row-who { grid-area: who; min-width: 0; }
.row-name { font-family: var(--font-display); font-size: 1.15rem; color: var(--ink); overflow-wrap: anywhere; }
.row-you {
  margin-left: 8px; padding: 0 6px; border-radius: 99px; vertical-align: middle;
  font-family: var(--font-mono); font-size: 0.7rem; color: #111827; background: var(--gold);
}
.row-sub { margin-top: 2px; font-size: 0.75rem; color: var(--ink-muted); overflow-wrap: anywhere; }
.row-mail { grid-area: mail; min-width: 0; font-size: 0.8125rem; color: var(--ink); overflow-wrap: anywhere; }
.row-muted { color: var(--ink-muted); font-style: italic; }
.row-status { grid-area: status; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-width: 0; }
.row-state { flex-basis: 100%; font-size: 0.75rem; color: var(--ink-muted); }
.row-state--active { color: #4ADE80; }
.row-state--expired { color: #FBBF24; }
.row-actions { grid-area: actions; display: flex; align-items: center; justify-content: flex-end; gap: 4px; }
.row-actions .row-danger { color: #FCA5A5 !important; }

.user-row--off .row-name, .user-row--off .row-mail, .user-row--off .row-avatar { opacity: 0.55; }
.inv-row--used { opacity: 0.6; }

.row-mail-inline { display: block; }

@media (max-width: 1023px) {
  .user-row, .inv-row {
    grid-template-columns: 40px minmax(0, 1fr) auto;
    grid-template-areas: 'avatar who actions' 'avatar status status';
    row-gap: 8px;
  }
  /* Three actions: their own line, under the dates. */
  .inv-row { grid-template-areas: 'avatar who who' 'avatar status status' 'avatar actions actions'; }
  .row-avatar { width: 40px; height: 40px; align-self: start; }
  .row-actions { gap: 0; }
}
</style>
