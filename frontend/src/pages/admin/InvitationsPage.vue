<template>
  <q-page class="invitations-page">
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
      <div class="page-heading">
        <div class="page-eyebrow">{{ t('admin.home.title') }}</div>
        <h1 class="page-title">{{ t('admin.invitations.title') }}</h1>
      </div>
      <q-btn
        unelevated no-caps
        icon="mdi-plus"
        :label="t('admin.invitations.create.title')"
        class="btn-create"
        @click="openCreate"
      />
    </div>

    <!-- Status filters -->
    <div class="filter-bar" role="group" :aria-label="t('admin.invitations.filterLabel')">
      <button
        v-for="f in filters"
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

    <q-inner-loading :showing="adminStore.loading && adminStore.invitations.length === 0">
      <q-spinner-dots size="40px" color="primary" />
    </q-inner-loading>

    <div class="invitations-grid">
      <div
        v-for="inv in filteredInvitations"
        :key="inv.id"
        class="inv-card"
        :class="`inv-card--${status(inv)}`"
      >
        <div class="inv-head">
          <div class="inv-email">
            <q-icon name="mdi-email-outline" size="14px" class="q-mr-xs" />
            <span v-if="inv.email">{{ inv.email }}</span>
            <span v-else class="inv-no-email">{{ t('admin.invitations.noEmail') }}</span>
          </div>
          <span class="role-badge" :class="`role-badge--${inv.assignedRole.toLowerCase()}`">
            {{ t(`layout.roles.${inv.assignedRole}`) }}
          </span>
        </div>

        <div class="inv-status-label">
          <q-icon :name="STATUS_ICON[status(inv)]" size="16px" />
          <span v-if="status(inv) === 'used'">{{ t('admin.invitations.used') }}</span>
          <span v-else-if="status(inv) === 'expired'">{{ t('admin.invitations.expiredOn', { date: formatDateTime(inv.expiresAt) }) }}</span>
          <span v-else>{{ t('admin.invitations.activeUntil', { date: formatDateTime(inv.expiresAt) }) }}</span>
        </div>

        <div class="inv-meta">
          {{ t('admin.invitations.createdBy', { name: inv.createdByPseudo, date: formatDateTime(inv.createdAt) }) }}
        </div>

        <!-- A used invitation is history: nothing to do with it -->
        <div v-if="!inv.used" class="inv-actions">
          <q-btn
            v-if="status(inv) === 'active' && inv.token"
            flat dense no-caps
            color="primary"
            icon="mdi-content-copy"
            :label="t('admin.invitations.copy')"
            @click="copyLink(inv)"
          />
          <q-btn
            flat dense no-caps
            color="primary"
            icon="mdi-clock-plus-outline"
            :label="t('admin.invitations.extend')"
            @click="adminStore.extendInvitation(inv.id)"
          />
          <q-btn
            flat dense no-caps
            color="negative"
            icon="mdi-close-circle-outline"
            :label="t('admin.invitations.revoke')"
            @click="confirmRevoke(inv)"
          />
        </div>
      </div>

      <div v-if="!adminStore.loading && filteredInvitations.length === 0" class="empty-state">
        <q-icon name="mdi-email-off-outline" size="48px" color="grey-6" />
        <p>{{ activeFilter === 'all' ? t('admin.invitations.emptyAll') : t('admin.invitations.emptyFiltered') }}</p>
        <q-btn
          v-if="activeFilter === 'all'"
          unelevated no-caps
          icon="mdi-plus"
          :label="t('admin.invitations.create.title')"
          class="btn-create"
          @click="openCreate"
        />
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import { AdminStore } from 'src/stores/admin';
import dialog from 'src/plugin/dialog';
import { copyText, registerLink } from 'src/utils/invitationLink';
import InvitationCreateDialog from 'src/components/form/user/InvitationCreateDialog.vue';
import type { AdminInvitationDto } from 'src/interfaces/api/admin/adminDto';

const $q = useQuasar();
const { t, locale } = useI18n();
const adminStore = AdminStore();

type Status = 'active' | 'used' | 'expired';
type FilterValue = 'all' | Status;
const STATUS_ICON: Record<Status, string> = {
  active: 'mdi-check-circle-outline',
  used: 'mdi-account-check-outline',
  expired: 'mdi-clock-alert-outline',
};

function status(inv: AdminInvitationDto): Status {
  if (inv.used) return 'used';
  return inv.isExpired ? 'expired' : 'active';
}

const activeFilter = ref<FilterValue>('all');
const filters = computed(() => [
  { value: 'all' as FilterValue, label: t('admin.invitations.filterAll'), count: adminStore.invitations.length },
  ...(['active', 'used', 'expired'] as const).map((s) => ({
    value: s as FilterValue,
    label: t(`admin.invitations.filter.${s}`),
    count: adminStore.invitations.filter((i) => status(i) === s).length,
  })),
]);

const filteredInvitations = computed(() =>
  activeFilter.value === 'all'
    ? adminStore.invitations
    : adminStore.invitations.filter((i) => status(i) === activeFilter.value)
);

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(locale.value === 'en' ? 'en-GB' : 'fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

function copyLink(inv: AdminInvitationDto) {
  if (inv.token) void copyText(registerLink(inv.token));
}

function confirmRevoke(inv: AdminInvitationDto) {
  dialog.showDialog(
    t('admin.invitations.revokeTitle'),
    inv.email
      ? t('admin.invitations.revokeMsgEmail', { email: inv.email })
      : t('admin.invitations.revokeMsg'),
    t('admin.invitations.revoke'),
    () => adminStore.revokeInvitation(inv.id),
  );
}

function openCreate() {
  $q.dialog({ component: InvitationCreateDialog }).onOk(() => {
    void adminStore.fetchInvitations();
  });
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
  display: flex; align-items: center; gap: 4px; flex-wrap: wrap;
}
.page-heading { flex: 1; min-width: 0; }
.page-eyebrow {
  font-family: 'Inter', sans-serif; font-size: 11px; font-weight: 500;
  text-transform: uppercase; letter-spacing: 0.1em; color: #6B7280; line-height: 1;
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

/* Grid */
.invitations-grid {
  position: relative; z-index: 1;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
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
.inv-card--active { border-left: 3px solid #10B981; }
.inv-card--used { border-left: 3px solid #9CA3AF; background: rgba(243, 244, 246, 0.85); }
.inv-card--expired { border-left: 3px solid #EF4444; background: rgba(254, 242, 242, 0.85); }

.inv-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.inv-email {
  font-family: 'Inter', sans-serif; font-size: 13px; font-weight: 500; color: #1E1B4B;
  display: flex; align-items: center; min-width: 0;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.inv-email > span { overflow: hidden; text-overflow: ellipsis; }
.inv-no-email { font-style: italic; color: #4B5563; font-weight: 400; }

.role-badge {
  font-family: 'Inter', sans-serif; font-size: 11px; font-weight: 500;
  padding: 2px 8px; border-radius: 9999px; border: 1px solid;
  display: inline-flex; align-items: center; flex-shrink: 0;
}
.role-badge--superadmin { background: rgba(99,102,241,0.10); border-color: rgba(99,102,241,0.25); color: #4F46E5; }
.role-badge--admin { background: rgba(245,158,11,0.10); border-color: rgba(245,158,11,0.30); color: #92400E; }
.role-badge--player { background: rgba(107,114,128,0.10); border-color: rgba(107,114,128,0.20); color: #4B5563; }

.inv-status-label {
  display: flex; align-items: center; gap: 6px;
  font-family: 'Inter', sans-serif; font-size: 13px; color: #4B5563;
}
.inv-card--active .inv-status-label { color: #047857; }
.inv-card--expired .inv-status-label { color: #B91C1C; }

.inv-meta { font-family: 'Inter', sans-serif; font-size: 12px; color: #4B5563; }
.inv-actions { display: flex; flex-wrap: wrap; gap: 4px 8px; margin-top: 4px; margin-left: -6px; }

.empty-state {
  display: flex; flex-direction: column; align-items: center; gap: 8px;
  padding: 48px 16px; color: #4B5563; font-family: 'Inter', sans-serif; font-size: 14px;
  grid-column: 1 / -1; text-align: center;
}

@media (max-width: 599px) {
  .invitations-page { padding: 12px; gap: 14px; }
  .page-header > .btn-create { width: 100%; margin-top: 8px; }
}
</style>
