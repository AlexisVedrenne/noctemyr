<template>
  <li
    class="admin-row user-row"
    :class="{ 'user-row--off': !user.isEnabled }"
  >
    <div class="row-avatar" aria-hidden="true" :style="{ '--avatar': avatarColor(user.pseudo) }">
      {{ user.pseudo.slice(0, 2).toUpperCase() }}
    </div>
    <div class="row-who">
      <div class="row-name">
        {{ user.pseudo }}
        <span v-if="isSelf" class="row-you">{{ t('admin.users.you') }}</span>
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
        <span v-if="user.storageUsedBytes" class="row-size">· {{ humanSize(user.storageUsedBytes) }}</span>
      </span>
    </div>
    <div class="row-actions">
      <q-btn
        flat no-caps
        icon="mdi-pencil-outline"
        :label="compact ? undefined : t('common.tooltipEdit')"
        :round="compact"
        :aria-label="t('admin.users.editAria', { name: user.pseudo })"
        @click="$emit('edit')"
      />
      <q-btn
        v-if="!isSelf"
        flat round
        icon="mdi-dots-vertical"
        :aria-label="t('admin.users.moreActions', { name: user.pseudo })"
      >
        <q-tooltip>{{ t('admin.users.moreActionsShort') }}</q-tooltip>
        <q-menu anchor="bottom right" self="top right">
          <q-list dense>
            <q-item clickable v-close-popup @click="$emit('toggle-enabled')">
              <q-item-section avatar>
                <q-icon :name="user.isEnabled ? 'mdi-account-off-outline' : 'mdi-account-check-outline'" />
              </q-item-section>
              <q-item-section>{{ user.isEnabled ? t('admin.users.disable') : t('admin.users.enable') }}</q-item-section>
            </q-item>
            <q-separator />
            <q-item clickable v-close-popup class="text-negative" @click="$emit('delete')">
              <q-item-section avatar><q-icon name="mdi-delete-outline" /></q-item-section>
              <q-item-section>{{ t('admin.users.delete.action') }}</q-item-section>
            </q-item>
          </q-list>
        </q-menu>
      </q-btn>
    </div>
  </li>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { formatDateTime, primaryRole, roleChip } from 'src/components/admin/adminRoles';
import { humanSize } from 'src/utils/mediaFile';
import type { AdminUserDto } from 'src/interfaces/api/admin/adminDto';

/** One account of the list (AdminAccounts): who, role, last sign-in, space used, actions. */
defineProps<{ user: AdminUserDto; isSelf: boolean; compact: boolean }>();
defineEmits<{ edit: []; 'toggle-enabled': []; delete: [] }>();
const { t, locale } = useI18n();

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
</script>

<style scoped lang="scss">
@use './admin-panel';
@use './admin-account-rows';
</style>
