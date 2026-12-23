<template>
  <q-dialog ref="dialogRef" no-backdrop-dismiss @hide="onDialogHide">
    <div class="seuil-dialog admin-user-dialog" role="dialog" :aria-labelledby="titleId">
      <q-form class="seuil-dialog-form" @submit="save">
        <SeuilDialogHead
          :title="props.user.pseudo"
          :subtitle="props.user.email || t('admin.users.noEmail')"
          icon="mdi-account-edit-outline"
          :title-id="titleId"
          @close="onDialogCancel"
        />

        <div class="seuil-dialog-body">
          <!-- Identity -->
          <section class="user-section" :aria-labelledby="`${titleId}-identity`">
            <h3 :id="`${titleId}-identity`" class="field-label">{{ t('admin.userDialog.identity') }}</h3>
            <div class="fields-row">
              <q-input
                v-model="form.pseudo"
                :label="t('admin.userDialog.pseudo')"
                outlined dense dark
                autocomplete="off"
                :rules="[(v: string) => !!v?.trim() || t('common.required')]"
                hide-bottom-space
                autofocus
              >
                <template #prepend><q-icon name="mdi-at" size="18px" /></template>
              </q-input>
              <q-input
                v-model="form.email"
                :label="t('admin.userDialog.email')"
                type="email"
                outlined dense dark
                autocomplete="off"
                :rules="emailRules"
                hide-bottom-space
              >
                <template #prepend><q-icon name="mdi-email-outline" size="18px" /></template>
              </q-input>
            </div>
            <div class="fields-row">
              <q-input v-model="form.firstName" :label="t('admin.userDialog.firstName')" outlined dense dark autocomplete="off" />
              <q-input v-model="form.lastName" :label="t('admin.userDialog.lastName')" outlined dense dark autocomplete="off" />
            </div>
          </section>

          <!-- Role: exactly one -->
          <section class="user-section">
            <h3 :id="`${titleId}-role`" class="field-label">{{ t('admin.userDialog.role') }}</h3>
            <RolePicker
              v-model="role"
              :labelledby="`${titleId}-role`"
              :disabled-roles="props.isSelf ? ['Admin', 'Player'] : []"
            />
            <p class="field-hint">
              {{ props.isSelf ? t('admin.userDialog.selfRoleHint') : t('admin.userDialog.roleNextLogin') }}
            </p>
          </section>

          <UserStorageLimit
            v-model="storageLimit"
            :used-bytes="props.user.storageUsedBytes"
            :instance-limit-mb="adminStore.settings?.accountStorageLimitMb ?? 0"
            :unlimited="role === 'SuperAdmin'"
          />

          <!-- Status -->
          <div class="user-line" :class="{ 'user-line--off': !form.isEnabled }">
            <q-icon :name="form.isEnabled ? 'mdi-account-check-outline' : 'mdi-account-off-outline'" size="20px" class="line-icon" />
            <div class="line-text">
              <div :id="`${titleId}-status`" class="line-title">
                {{ form.isEnabled ? t('admin.userDialog.enabledTitle') : t('admin.userDialog.disabledTitle') }}
              </div>
              <div class="line-desc">
                {{ props.isSelf ? t('admin.userDialog.selfStatusHint')
                  : form.isEnabled ? t('admin.userDialog.enabledDesc') : t('admin.userDialog.disabledDesc') }}
              </div>
            </div>
            <q-toggle v-model="form.isEnabled" dark :disable="props.isSelf" :aria-labelledby="`${titleId}-status`" />
          </div>

          <!-- Password reset -->
          <div class="user-line">
            <q-icon name="mdi-email-lock-outline" size="20px" class="line-icon" />
            <div class="line-text">
              <div class="line-title">{{ t('admin.userDialog.resetTitle') }}</div>
              <div class="line-desc">
                {{ props.user.email ? t('admin.userDialog.resetDesc', { email: props.user.email }) : t('admin.userDialog.resetNoEmail') }}
              </div>
            </div>
            <q-btn
              flat no-caps
              :label="t('admin.userDialog.resetBtn')"
              :disable="!props.user.email"
              :loading="sendingReset"
              @click="sendReset"
            />
          </div>

          <div v-if="errorMsg" class="dialog-error" role="alert">
            <q-icon name="mdi-alert-circle-outline" size="18px" />
            <span>{{ errorMsg }}</span>
          </div>
        </div>

        <div class="seuil-dialog-foot">
          <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('common.cancel')" @click="onDialogCancel" />
          <q-btn type="submit" unelevated no-caps class="seuil-dialog-ok" :label="t('common.save')" :loading="saving" />
        </div>
      </q-form>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';
import { AdminStore } from 'src/stores/admin';
import { apiErrorMessage } from 'src/plugin/apiError';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';
import RolePicker from 'src/components/admin/RolePicker.vue';
import UserStorageLimit from 'src/components/admin/UserStorageLimit.vue';
import { primaryRole, roleId, type AccountRole } from 'src/components/admin/adminRoles';
import type { AdminUserDto } from 'src/interfaces/api/admin/adminDto';

const props = defineProps<{ user: AdminUserDto; isSelf: boolean }>();
defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogCancel, onDialogOK } = useDialogPluginComponent();
const { t } = useI18n();
const adminStore = AdminStore();
const titleId = `user-${Math.random().toString(36).slice(2, 8)}`;

const form = ref({
  pseudo: props.user.pseudo,
  firstName: props.user.firstName ?? '',
  lastName: props.user.lastName ?? '',
  email: props.user.email ?? '',
  isEnabled: props.user.isEnabled,
});
// Highest role first if an old account still has several.
const role = ref<AccountRole>(primaryRole(props.user));
// Undefined = the number typed is not valid: its field says so.
const storageLimit = ref<number | null | undefined>(props.user.storageLimitMb);
const saving = ref(false);
const sendingReset = ref(false);
const errorMsg = ref('');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const emailRules = [
  (v: string) => !v?.trim() || EMAIL_RE.test(v.trim()) || t('admin.userDialog.emailInvalid'),
  // The server keeps the address when the field is blank: say so instead of failing silently.
  (v: string) => !!v?.trim() || !props.user.email || t('admin.userDialog.emailRequired'),
];

async function save() {
  errorMsg.value = '';
  saving.value = true;
  try {
    if (storageLimit.value !== undefined && storageLimit.value !== props.user.storageLimitMb)
      await adminStore.setStorageLimit(props.user.id, storageLimit.value);
    await adminStore.updateUser(props.user.id, {
      pseudo: form.value.pseudo.trim(),
      firstName: form.value.firstName.trim(),
      lastName: form.value.lastName.trim(),
      email: form.value.email.trim(),
      roleIds: [roleId(role.value)],
      isEnabled: form.value.isEnabled,
    });
    onDialogOK();
  } catch (error: unknown) {
    // Keep the dialog and what was typed: the message says what to fix.
    errorMsg.value = apiErrorMessage(error);
  } finally {
    saving.value = false;
  }
}

async function sendReset() {
  sendingReset.value = true;
  await adminStore.sendPasswordReset(props.user.id);
  sendingReset.value = false;
}
</script>

<style scoped>
.admin-user-dialog { width: 600px; }
.user-section { display: flex; flex-direction: column; gap: 12px; }
.field-label { margin: 0; font-family: var(--sd-mono); font-size: 0.75rem; font-weight: 400; letter-spacing: 0.1em; text-transform: uppercase; color: var(--sd-ink-muted); }
.field-hint { margin: 0; font-size: 0.75rem; color: var(--sd-ink-muted); }
.fields-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }

/* Status and reset: one line each, the action on the right */
.user-line {
  display: flex; align-items: center; gap: 12px;
  padding: 12px 16px; border: 1px solid var(--sd-line-soft); border-radius: 4px; background: rgba(4, 8, 15, 0.45);
}
.user-line--off { border-color: rgba(248, 113, 113, 0.4); }
.line-icon { color: var(--sd-gold); flex-shrink: 0; }
.user-line--off .line-icon { color: #FCA5A5; }
.line-text { flex: 1; min-width: 0; }
.line-title { font-family: var(--sd-display); font-size: 1.05rem; color: var(--sd-ink); }
.line-desc { margin-top: 2px; font-size: 0.75rem; line-height: 1.45; color: var(--sd-ink-muted); overflow-wrap: anywhere; }

@media (max-width: 599px) {
  .fields-row { grid-template-columns: 1fr; }
  .user-line { flex-wrap: wrap; }
}
</style>
