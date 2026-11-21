<template>
  <q-dialog ref="dialogRef" no-backdrop-dismiss @hide="onDialogHide">
    <div class="admin-user-dialog">
      <q-form class="dialog-form" @submit="save">
        <div class="header-bar" />
        <div class="dialog-header">
          <div class="user-avatar" aria-hidden="true">{{ initials }}</div>
          <div class="header-info">
            <h2 class="header-title">{{ props.user.pseudo }}</h2>
            <div class="header-subtitle">{{ props.user.email || t('admin.users.noEmail') }}</div>
          </div>
          <q-btn
            flat round dense
            icon="mdi-close"
            size="sm"
            color="grey-4"
            :aria-label="t('common.close')"
            @click="onDialogCancel"
          />
        </div>

        <div class="dialog-body">
          <!-- Identity -->
          <div class="section-card">
            <div class="section-header">
              <q-icon name="mdi-account-outline" size="14px" />
              <span>{{ t('admin.userDialog.identity') }}</span>
            </div>
            <div class="fields-row">
              <q-input
                v-model="form.pseudo"
                :label="t('admin.userDialog.pseudo')"
                outlined dense dark color="primary"
                autocomplete="off"
                class="dialog-input"
                :rules="[(v: string) => !!v?.trim() || t('common.required')]"
                hide-bottom-space
                autofocus
              >
                <template #prepend>
                  <q-icon name="mdi-at" color="primary" size="18px" />
                </template>
              </q-input>
              <q-input
                v-model="form.email"
                :label="t('admin.userDialog.email')"
                type="email"
                outlined dense dark color="primary"
                autocomplete="off"
                class="dialog-input"
                :rules="emailRules"
                hide-bottom-space
              >
                <template #prepend>
                  <q-icon name="mdi-email-outline" color="primary" size="18px" />
                </template>
              </q-input>
            </div>
            <div class="fields-row">
              <q-input
                v-model="form.firstName"
                :label="t('admin.userDialog.firstName')"
                outlined dense dark color="primary"
                autocomplete="off"
                class="dialog-input"
              >
                <template #prepend>
                  <q-icon name="mdi-account-outline" color="primary" size="18px" />
                </template>
              </q-input>
              <q-input
                v-model="form.lastName"
                :label="t('admin.userDialog.lastName')"
                outlined dense dark color="primary"
                autocomplete="off"
                class="dialog-input"
              >
                <template #prepend>
                  <q-icon name="mdi-card-account-details-outline" color="primary" size="18px" />
                </template>
              </q-input>
            </div>
          </div>

          <!-- Role: exactly one -->
          <div class="section-card">
            <div id="admin-user-role-label" class="section-header">
              <q-icon name="mdi-shield-account-outline" size="14px" />
              <span>{{ t('admin.userDialog.role') }}</span>
            </div>
            <div class="role-options" role="radiogroup" aria-labelledby="admin-user-role-label">
              <button
                v-for="role in ROLES"
                :key="role.id"
                type="button"
                role="radio"
                class="role-option"
                :class="{ active: roleId === role.id }"
                :aria-checked="roleId === role.id"
                :disabled="props.isSelf && role.name !== 'SuperAdmin'"
                @click="roleId = role.id"
              >
                <q-icon :name="role.icon" size="18px" class="role-option-icon" />
                <span class="role-option-text">
                  <span class="role-option-name">{{ t(`layout.roles.${role.name}`) }}</span>
                  <span class="role-option-desc">{{ t(`admin.roleDesc.${role.name}`) }}</span>
                </span>
              </button>
            </div>
            <div class="field-hint">
              {{ props.isSelf ? t('admin.userDialog.selfRoleHint') : t('admin.userDialog.roleNextLogin') }}
            </div>
          </div>

          <!-- Status -->
          <div class="section-card status-row" :class="{ disabled: !form.isEnabled }">
            <div class="status-info">
              <q-icon
                :name="form.isEnabled ? 'mdi-account-check-outline' : 'mdi-account-off-outline'"
                size="20px"
                :class="form.isEnabled ? 'status-icon--active' : 'status-icon--off'"
              />
              <div>
                <div id="admin-user-status-label" class="status-title">
                  {{ form.isEnabled ? t('admin.userDialog.enabledTitle') : t('admin.userDialog.disabledTitle') }}
                </div>
                <div class="status-desc">
                  {{ props.isSelf ? t('admin.userDialog.selfStatusHint')
                    : form.isEnabled ? t('admin.userDialog.enabledDesc') : t('admin.userDialog.disabledDesc') }}
                </div>
              </div>
            </div>
            <q-toggle
              v-model="form.isEnabled"
              color="primary"
              dark
              :disable="props.isSelf"
              aria-labelledby="admin-user-status-label"
            />
          </div>

          <!-- Password reset -->
          <div class="section-card reset-row">
            <div class="reset-info">
              <q-icon name="mdi-email-lock-outline" size="18px" class="reset-icon" />
              <div>
                <div class="reset-title">{{ t('admin.userDialog.resetTitle') }}</div>
                <div class="reset-desc">
                  {{ props.user.email ? t('admin.userDialog.resetDesc', { email: props.user.email }) : t('admin.userDialog.resetNoEmail') }}
                </div>
              </div>
            </div>
            <q-btn
              flat no-caps dense
              :label="t('admin.userDialog.resetBtn')"
              class="btn-reset"
              :disable="!props.user.email"
              :loading="sendingReset"
              @click="sendReset"
            />
          </div>
        </div>

        <!-- Outside the scrolling body: always visible next to the buttons -->
        <div v-if="errorMsg" class="dialog-error" role="alert">
          <q-icon name="mdi-alert-circle-outline" size="18px" />
          <span>{{ errorMsg }}</span>
        </div>

        <div class="dialog-footer">
          <button type="button" class="btn-cancel" @click="onDialogCancel">{{ t('common.cancel') }}</button>
          <q-btn
            type="submit"
            unelevated no-caps
            icon="mdi-content-save-outline"
            :label="t('common.save')"
            class="btn-submit"
            :loading="saving"
          />
        </div>
      </q-form>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';
import { AdminStore } from 'src/stores/admin';
import { apiErrorMessage } from 'src/plugin/apiError';
import type { AdminUserDto } from 'src/interfaces/api/admin/adminDto';

const props = defineProps<{ user: AdminUserDto; isSelf: boolean }>();
defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogCancel, onDialogOK } = useDialogPluginComponent();
const { t } = useI18n();
const adminStore = AdminStore();

// Same ids as the server seed (NoctarisContext). One role per account.
const ROLES = [
  { id: '11111111-1111-1111-1111-111111111111', name: 'SuperAdmin', icon: 'mdi-shield-crown-outline' },
  { id: '22222222-2222-2222-2222-222222222222', name: 'Admin', icon: 'mdi-shield-half-full' },
  { id: '33333333-3333-3333-3333-333333333333', name: 'Player', icon: 'mdi-account-outline' },
] as const;

const form = ref({
  pseudo: props.user.pseudo,
  firstName: props.user.firstName ?? '',
  lastName: props.user.lastName ?? '',
  email: props.user.email ?? '',
  isEnabled: props.user.isEnabled,
});
// Highest role first if an old account still has several.
const roleId = ref<string>(
  ROLES.find((r) => props.user.roles.some((ur) => ur.id === r.id))?.id ?? ROLES[2].id
);
const saving = ref(false);
const sendingReset = ref(false);
const errorMsg = ref('');

const initials = computed(() => props.user.pseudo.slice(0, 2).toUpperCase());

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
    await adminStore.updateUser(props.user.id, {
      pseudo: form.value.pseudo.trim(),
      firstName: form.value.firstName.trim(),
      lastName: form.value.lastName.trim(),
      email: form.value.email.trim(),
      roleIds: [roleId.value],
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

<style scoped lang="scss">
.admin-user-dialog {
  width: 500px;
  max-width: 96vw;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  background: rgba(15, 12, 40, 0.92);
  backdrop-filter: blur(28px) saturate(1.6);
  -webkit-backdrop-filter: blur(28px) saturate(1.6);
  border: 1px solid rgba(167, 139, 250, 0.16);
  border-radius: 20px;
  box-shadow:
    0 32px 72px rgba(0, 0, 0, 0.55),
    0 0 0 1px rgba(255, 255, 255, 0.05),
    inset 0 1px 0 rgba(255, 255, 255, 0.07);
  overflow: hidden;
  color: #EEF2FF;
}

/* ── Header bar ── */
.header-bar {
  height: 3px;
  background: linear-gradient(90deg, #6366F1 0%, #A78BFA 55%, #F59E0B 100%);
  flex-shrink: 0;
}

/* ── Header ── */
.dialog-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 20px;
  background: rgba(99, 102, 241, 0.07);
  border-bottom: 1px solid rgba(167, 139, 250, 0.10);
  flex-shrink: 0;
}

.user-avatar {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: linear-gradient(135deg, rgba(99, 102, 241, 0.35) 0%, rgba(167, 139, 250, 0.25) 100%);
  border: 1px solid rgba(167, 139, 250, 0.30);
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: 'Inter', sans-serif;
  font-size: 14px;
  font-weight: 700;
  color: #A78BFA;
  letter-spacing: 0.03em;
  flex-shrink: 0;
}

.header-info {
  flex: 1;
  min-width: 0;
}

.header-title {
  margin: 0;
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #EEF2FF;
  line-height: 1.2;
}

.header-subtitle {
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  color: #A5B4FC;
  margin-top: 1px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ── Body ── */
.dialog-body {
  flex: 1;
  overflow-y: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

/* ── Section cards ── */
.section-card {
  background: rgba(99, 102, 241, 0.05);
  border: 1px solid rgba(167, 139, 250, 0.10);
  border-radius: 12px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.section-header {
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.09em;
  color: #A5B4FC;
}

.fields-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

/* ── Role options (one role per account) ── */
.role-options {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.role-option {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 100%;
  padding: 10px 12px;
  border-radius: 10px;
  text-align: left;
  font-family: 'Inter', sans-serif;
  cursor: pointer;
  border: 1px solid rgba(167, 139, 250, 0.18);
  background: rgba(255, 255, 255, 0.03);
  color: #C7D2FE;
  transition: all 150ms ease;

  &:hover:not(:disabled) {
    border-color: rgba(167, 139, 250, 0.40);
    background: rgba(99, 102, 241, 0.08);
  }

  &:focus-visible {
    outline: 2px solid #A78BFA;
    outline-offset: 2px;
  }

  &.active {
    background: rgba(99, 102, 241, 0.20);
    border-color: rgba(129, 140, 248, 0.75);
    box-shadow: 0 0 0 1px rgba(99, 102, 241, 0.25);
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.45;
  }
}

.role-option-icon { margin-top: 1px; color: #A5B4FC; }
.role-option.active .role-option-icon { color: #C4B5FD; }

.role-option-text { display: flex; flex-direction: column; gap: 2px; }
.role-option-name { font-size: 13px; font-weight: 600; color: #EEF2FF; }
.role-option-desc { font-size: 12px; color: #A5B4FC; line-height: 1.35; }

.field-hint {
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  color: #A5B4FC;
}

.dialog-form { display: contents; }

@media (max-width: 599px) {
  .fields-row { grid-template-columns: 1fr; }
}

.dialog-error {
  margin: 0 16px 4px;
  flex-shrink: 0;
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(239, 68, 68, 0.12);
  border: 1px solid rgba(248, 113, 113, 0.35);
  color: #FECACA;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
}

/* ── Status row ── */
.status-row {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  transition: border-color 200ms;

  &.disabled {
    border-color: rgba(239, 68, 68, 0.18);
    background: rgba(239, 68, 68, 0.04);
  }
}

.status-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.status-icon--active { color: #34D399; }
.status-icon--off    { color: rgba(248, 113, 113, 0.70); }

.status-title {
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  font-weight: 500;
  color: #EEF2FF;
}

.status-desc {
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  color: #A5B4FC;
  margin-top: 1px;
}

/* ── Reset row ── */
.reset-row {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-color: rgba(245, 158, 11, 0.12);
  background: rgba(245, 158, 11, 0.03);
}

.reset-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.reset-icon { color: rgba(251, 191, 36, 0.60); }

.reset-title {
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  font-weight: 500;
  color: #EEF2FF;
}

.reset-desc {
  font-family: 'Inter', sans-serif;
  font-size: 11px;
  color: #A5B4FC;
  margin-top: 1px;
}

.btn-reset {
  font-family: 'Inter', sans-serif !important;
  font-size: 12px !important;
  font-weight: 500 !important;
  color: rgba(251, 191, 36, 0.70) !important;
  border: 1px solid rgba(245, 158, 11, 0.25) !important;
  border-radius: 8px !important;
  padding: 4px 14px !important;
  transition: all 150ms !important;

  &:hover {
    color: rgba(251, 191, 36, 0.95) !important;
    border-color: rgba(245, 158, 11, 0.50) !important;
    background: rgba(245, 158, 11, 0.08) !important;
  }
}

/* ── Footer ── */
.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 20px;
  border-top: 1px solid rgba(167, 139, 250, 0.08);
  flex-shrink: 0;
}

.btn-cancel {
  background: none;
  border: none;
  cursor: pointer;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  color: #A5B4FC;
  padding: 8px 12px;
  border-radius: 6px;
  transition: color 150ms, background 150ms;

  &:hover {
    color: rgba(165, 180, 252, 0.90);
    background: rgba(255, 255, 255, 0.05);
  }
}

.btn-submit {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important;
  font-size: 13px !important;
  font-weight: 600 !important;
  padding: 6px 20px !important;
  border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.40) !important;

  &:hover:not([disabled]) {
    box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important;
    transform: translateY(-1px);
  }
}

/* ── Inputs ── */
.dialog-input {
  :deep(.q-field__control) { background: rgba(255, 255, 255, 0.04); border-radius: 8px; }
  :deep(.q-field--outlined .q-field__control:before) { border-color: rgba(167, 139, 250, 0.18); border-radius: 8px; }
  :deep(.q-field--outlined.q-field--focused .q-field__control:after) {
    border-color: rgba(99, 102, 241, 0.55);
    border-radius: 8px;
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.10);
  }
  :deep(.q-field__label) { color: #A5B4FC; font-family: 'Inter', sans-serif; }
  :deep(.q-field__native), :deep(.q-field__input) { color: #EEF2FF; font-family: 'Inter', sans-serif; font-size: 14px; }
  :deep(.q-field__native::placeholder) { color: rgba(165, 180, 252, 0.25); }
  :deep(.q-select__dropdown-icon) { color: #A5B4FC; }
  :deep(.q-field--error .q-field__bottom) { color: #F87171; font-family: 'Inter', sans-serif; font-size: 11px; }
}
</style>
