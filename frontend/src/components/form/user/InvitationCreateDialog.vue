<template>
  <q-dialog ref="dialogRef" no-backdrop-dismiss @hide="onDialogHide">
    <div class="create-dialog">
      <q-form class="dialog-form" @submit="create">
        <div class="header-bar" />
        <div class="dialog-header">
          <div class="header-icon" aria-hidden="true"><q-icon name="mdi-email-fast-outline" size="16px" /></div>
          <h2 class="header-title">
            {{ result ? t('admin.invitations.create.doneTitle') : t('admin.invitations.create.title') }}
          </h2>
          <q-btn
            flat round dense
            icon="mdi-close"
            size="sm"
            color="grey-4"
            :aria-label="t('common.close')"
            @click="close"
          />
        </div>

        <!-- Step 1: the form -->
        <div v-if="!result" class="dialog-body">
          <q-input
            v-model="email"
            :label="t('admin.invitations.create.email')"
            type="email"
            outlined dense dark color="primary"
            autocomplete="off"
            class="dialog-input"
            :hint="email.trim() ? t('admin.invitations.create.emailHintMail') : t('admin.invitations.create.emailHintNone')"
            :rules="[(v: string) => !v?.trim() || EMAIL_RE.test(v.trim()) || t('admin.userDialog.emailInvalid')]"
            autofocus
          >
            <template #prepend>
              <q-icon name="mdi-email-outline" color="primary" size="18px" />
            </template>
          </q-input>

          <div>
            <div id="invite-role-label" class="field-label">{{ t('admin.invitations.create.role') }}</div>
            <div class="role-options" role="radiogroup" aria-labelledby="invite-role-label">
              <button
                v-for="r in ROLES"
                :key="r.name"
                type="button"
                role="radio"
                class="role-option"
                :class="{ active: role === r.name }"
                :aria-checked="role === r.name"
                @click="role = r.name"
              >
                <q-icon :name="r.icon" size="18px" class="role-option-icon" />
                <span class="role-option-text">
                  <span class="role-option-name">{{ t(`layout.roles.${r.name}`) }}</span>
                  <span class="role-option-desc">{{ t(`admin.roleDesc.${r.name}`) }}</span>
                </span>
              </button>
            </div>
          </div>

          <div>
            <div id="invite-duration-label" class="field-label">{{ t('admin.invitations.create.duration') }}</div>
            <q-btn-toggle
              v-model="hours"
              :options="DURATIONS.map((d) => ({ value: d, label: t('admin.invitations.create.days', d / 24) }))"
              no-caps unelevated
              toggle-color="primary"
              color="transparent"
              text-color="indigo-2"
              class="duration-toggle"
              aria-labelledby="invite-duration-label"
            />
          </div>

          <div v-if="errorMsg" class="dialog-error" role="alert">
            <q-icon name="mdi-alert-circle-outline" size="18px" />
            <span>{{ errorMsg }}</span>
          </div>
        </div>

        <!-- Step 2: the link, always shown (mail or not, clipboard or not) -->
        <div v-else class="dialog-body">
          <p class="result-text" :class="{ 'result-text--warn': !!result.email && !result.emailSent }" role="status">
            <q-icon
              :name="result.email && !result.emailSent ? 'mdi-alert-outline' : 'mdi-check-circle-outline'"
              size="18px"
            />
            <span>{{ resultMessage }}</span>
          </p>
          <q-input
            :model-value="result.link"
            :label="t('admin.invitations.create.link')"
            readonly
            outlined dense dark color="primary"
            class="dialog-input"
            @focus="(e: Event) => (e.target as HTMLInputElement).select()"
          >
            <template #append>
              <q-btn
                flat dense no-caps
                icon="mdi-content-copy"
                :label="t('admin.invitations.copy')"
                color="indigo-2"
                @click="copy"
              />
            </template>
          </q-input>
          <p class="result-hint">{{ t('admin.invitations.create.validUntil', { date: formatDateTime(result.expiresAt) }) }}</p>
        </div>

        <div class="dialog-footer">
          <template v-if="!result">
            <button type="button" class="btn-cancel" @click="close">{{ t('common.cancel') }}</button>
            <q-btn
              type="submit"
              unelevated no-caps
              :label="email.trim() ? t('admin.invitations.create.submitMail') : t('admin.invitations.create.submit')"
              class="btn-submit"
              :loading="creating"
            />
          </template>
          <q-btn v-else unelevated no-caps :label="t('common.close')" class="btn-submit" @click="close" />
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
import { copyText, registerLink } from 'src/utils/invitationLink';

defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();
const { t, locale } = useI18n();
const adminStore = AdminStore();

const ROLES = [
  { name: 'Player', icon: 'mdi-account-outline' },
  { name: 'Admin', icon: 'mdi-shield-half-full' },
  { name: 'SuperAdmin', icon: 'mdi-shield-crown-outline' },
] as const;
const DURATIONS = [24, 72, 168];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const email = ref('');
const role = ref<string>('Player');
const hours = ref(72);
const creating = ref(false);
const errorMsg = ref('');
const result = ref<{ link: string; email: string; emailSent: boolean; expiresAt: string } | null>(null);

const resultMessage = computed(() => {
  if (!result.value) return '';
  if (!result.value.email) return t('admin.invitations.create.doneNoEmail');
  return result.value.emailSent
    ? t('admin.invitations.create.doneMailed', { email: result.value.email })
    : t('admin.invitations.create.doneMailFailed', { email: result.value.email });
});

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString(locale.value === 'en' ? 'en-GB' : 'fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

async function create() {
  errorMsg.value = '';
  creating.value = true;
  try {
    const typed = email.value.trim();
    const created = await adminStore.createInvitation({ email: typed || null, assignedRole: role.value, expiresInHours: hours.value });
    result.value = {
      link: registerLink(created.token),
      email: typed,
      emailSent: created.emailSent,
      expiresAt: new Date(Date.now() + hours.value * 3600e3).toISOString(),
    };
    // Convenience only: the link stays on screen if the browser refuses.
    await copyText(result.value.link);
  } catch (error: unknown) {
    errorMsg.value = apiErrorMessage(error);
  } finally {
    creating.value = false;
  }
}

function copy() {
  if (result.value) void copyText(result.value.link);
}

function close() {
  if (result.value) onDialogOK();
  else onDialogCancel();
}
</script>

<style scoped lang="scss">
.create-dialog {
  width: 480px; max-width: 96vw; max-height: 92vh;
  display: flex; flex-direction: column;
  background: rgba(20, 17, 56, 0.94);
  backdrop-filter: blur(24px) saturate(1.5);
  -webkit-backdrop-filter: blur(24px) saturate(1.5);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 20px;
  box-shadow: 0 24px 60px rgba(0,0,0,0.42), 0 0 0 1px rgba(255,255,255,0.06), inset 0 1px 0 rgba(255,255,255,0.08);
  overflow: hidden; color: #EEF2FF;
}
.dialog-form { display: contents; }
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
.header-title { flex: 1; margin: 0; font-family: 'Gloock', serif; font-size: 1rem; font-weight: 400; color: #EEF2FF; }
.dialog-body {
  flex: 1; overflow-y: auto; padding: 20px; display: flex; flex-direction: column; gap: 16px;
}
.field-label {
  font-family: 'Inter', sans-serif; font-size: 11px; font-weight: 600;
  text-transform: uppercase; letter-spacing: 0.09em; color: #A5B4FC; margin-bottom: 8px;
}

.role-options { display: flex; flex-direction: column; gap: 6px; }
.role-option {
  display: flex; align-items: flex-start; gap: 10px; width: 100%;
  padding: 10px 12px; border-radius: 10px; text-align: left;
  font-family: 'Inter', sans-serif; cursor: pointer;
  border: 1px solid rgba(167, 139, 250, 0.18);
  background: rgba(255, 255, 255, 0.03);
  color: #C7D2FE;
  transition: all 150ms ease;

  &:hover { border-color: rgba(167, 139, 250, 0.40); background: rgba(99, 102, 241, 0.08); }
  &:focus-visible { outline: 2px solid #A78BFA; outline-offset: 2px; }
  &.active {
    background: rgba(99, 102, 241, 0.20);
    border-color: rgba(129, 140, 248, 0.75);
    box-shadow: 0 0 0 1px rgba(99, 102, 241, 0.25);
  }
}
.role-option-icon { margin-top: 1px; color: #A5B4FC; }
.role-option-text { display: flex; flex-direction: column; gap: 2px; }
.role-option-name { font-size: 13px; font-weight: 600; color: #EEF2FF; }
.role-option-desc { font-size: 12px; color: #A5B4FC; line-height: 1.35; }

.duration-toggle {
  border: 1px solid rgba(167, 139, 250, 0.25);
  border-radius: 8px;
  :deep(.q-btn) { font-family: 'Inter', sans-serif; font-size: 13px; }
}

.dialog-error, .result-text {
  display: flex; align-items: flex-start; gap: 8px; margin: 0;
  padding: 10px 12px; border-radius: 10px;
  font-family: 'Inter', sans-serif; font-size: 13px;
}
.dialog-error {
  background: rgba(239, 68, 68, 0.12); border: 1px solid rgba(248, 113, 113, 0.35); color: #FECACA;
}
.result-text {
  background: rgba(16, 185, 129, 0.10); border: 1px solid rgba(52, 211, 153, 0.30); color: #A7F3D0;
}
.result-text--warn {
  background: rgba(245, 158, 11, 0.10); border-color: rgba(251, 191, 36, 0.35); color: #FDE68A;
}
.result-hint { margin: 0; font-family: 'Inter', sans-serif; font-size: 12px; color: #A5B4FC; }

.dialog-input :deep(.q-field__control) { background: rgba(255,255,255,0.05); border-radius: 8px; }
.dialog-input :deep(.q-field--outlined .q-field__control:before) { border-color: rgba(167,139,250,0.20); border-radius: 8px; }
.dialog-input :deep(.q-field__label) { color: #A5B4FC; font-family: 'Inter', sans-serif; }
.dialog-input :deep(.q-field__native), .dialog-input :deep(.q-field__input) { color: #EEF2FF; font-family: 'Inter', sans-serif; font-size: 14px; }
.dialog-input :deep(.q-field__messages) { color: #A5B4FC; }
.dialog-input :deep(.q-field--error .q-field__bottom) { color: #F87171; }

.dialog-footer {
  display: flex; align-items: center; justify-content: flex-end; gap: 10px;
  padding: 14px 20px; border-top: 1px solid rgba(167,139,250,0.10); flex-shrink: 0;
}
.btn-cancel {
  background: none; border: none; cursor: pointer;
  font-family: 'Inter', sans-serif; font-size: 13px; color: #A5B4FC;
  padding: 8px 12px; border-radius: 6px; transition: color 150ms, background 150ms;
}
.btn-cancel:hover { color: #E0E7FF; background: rgba(255,255,255,0.05); }
.btn-submit {
  background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%) !important;
  color: #fff !important; font-size: 13px !important; font-weight: 600 !important;
  padding: 6px 20px !important; border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99,102,241,0.40) !important;
}
</style>
