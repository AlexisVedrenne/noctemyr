<template>
  <q-dialog ref="dialogRef" no-backdrop-dismiss @hide="onDialogHide">
    <div class="seuil-dialog invite-dialog" role="dialog" :aria-labelledby="titleId">
      <q-form class="seuil-dialog-form" @submit="create">
        <SeuilDialogHead
          :title="result ? t('admin.invitations.create.doneTitle') : t('admin.invitations.create.title')"
          icon="mdi-email-fast-outline"
          :title-id="titleId"
          @close="close"
        />

        <!-- Step 1: the form -->
        <div v-if="!result" class="seuil-dialog-body">
          <q-input
            v-model="email"
            :label="t('admin.invitations.create.email')"
            type="email"
            outlined dense dark
            autocomplete="off"
            :hint="email.trim() ? t('admin.invitations.create.emailHintMail') : t('admin.invitations.create.emailHintNone')"
            :rules="[(v: string) => !v?.trim() || EMAIL_RE.test(v.trim()) || t('admin.userDialog.emailInvalid')]"
            autofocus
          >
            <template #prepend><q-icon name="mdi-email-outline" size="18px" /></template>
          </q-input>

          <section class="invite-section">
            <h3 :id="`${titleId}-role`" class="field-label">{{ t('admin.invitations.create.role') }}</h3>
            <RolePicker v-model="role" :labelledby="`${titleId}-role`" />
          </section>

          <section class="invite-section">
            <h3 :id="`${titleId}-duration`" class="field-label">{{ t('admin.invitations.create.duration') }}</h3>
            <div class="duration-toggle" role="radiogroup" :aria-labelledby="`${titleId}-duration`">
              <button
                v-for="d in DURATIONS"
                :key="d"
                type="button"
                role="radio"
                class="duration-btn"
                :class="{ 'duration-btn--on': hours === d }"
                :aria-checked="hours === d"
                @click="hours = d"
              >
                {{ t('admin.invitations.create.days', d / 24) }}
              </button>
            </div>
          </section>

          <div v-if="errorMsg" class="dialog-error" role="alert">
            <q-icon name="mdi-alert-circle-outline" size="18px" />
            <span>{{ errorMsg }}</span>
          </div>
        </div>

        <!-- Step 2: the link, always shown (mail or not, clipboard or not) -->
        <div v-else class="seuil-dialog-body">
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
            outlined dense dark
            @focus="(e: Event) => (e.target as HTMLInputElement).select()"
          >
            <template #append>
              <q-btn flat dense no-caps icon="mdi-content-copy" :label="t('admin.invitations.copy')" @click="copy" />
            </template>
          </q-input>
          <p class="field-hint">{{ t('admin.invitations.create.validUntil', { date: formatDateTime(result.expiresAt, locale) }) }}</p>
        </div>

        <div class="seuil-dialog-foot">
          <template v-if="!result">
            <q-btn flat no-caps class="seuil-dialog-cancel" :label="t('common.cancel')" @click="close" />
            <q-btn
              type="submit"
              unelevated no-caps
              class="seuil-dialog-ok"
              :label="email.trim() ? t('admin.invitations.create.submitMail') : t('admin.invitations.create.submit')"
              :loading="creating"
            />
          </template>
          <q-btn v-else unelevated no-caps class="seuil-dialog-ok" :label="t('common.close')" @click="close" />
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
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';
import RolePicker from 'src/components/admin/RolePicker.vue';
import { formatDateTime, type AccountRole } from 'src/components/admin/adminRoles';

defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide, onDialogOK, onDialogCancel } = useDialogPluginComponent();
const { t, locale } = useI18n();
const adminStore = AdminStore();
const titleId = `invite-${Math.random().toString(36).slice(2, 8)}`;

const DURATIONS = [24, 72, 168];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const email = ref('');
const role = ref<AccountRole>('Player');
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

<style scoped>
.invite-section { display: flex; flex-direction: column; gap: 12px; }
.field-label { margin: 0; font-family: var(--sd-mono); font-size: 0.75rem; font-weight: 400; letter-spacing: 0.1em; text-transform: uppercase; color: var(--sd-ink-muted); }
.field-hint { margin: 0; font-size: 0.75rem; color: var(--sd-ink-muted); }

/* Link lifetime: three choices, the chosen one gold */
.duration-toggle { display: grid; grid-template-columns: repeat(3, 1fr); border: 1px solid var(--sd-line-soft); border-radius: 4px; overflow: hidden; }
.duration-btn {
  min-height: 40px; background: none; border: 0; color: var(--sd-ink-muted); font: inherit; cursor: pointer;
}
.duration-btn + .duration-btn { border-left: 1px solid var(--sd-line-soft); }
.duration-btn:hover { color: var(--sd-ink); }
.duration-btn:focus-visible { outline: 2px solid var(--sd-gold); outline-offset: -2px; }
.duration-btn--on, .duration-btn--on:hover { background: var(--sd-gold); color: #111827; }

.result-text {
  display: flex; align-items: flex-start; gap: 8px; margin: 0; padding: 8px 12px; border-radius: 4px;
  background: rgba(22, 163, 74, 0.12); border: 1px solid rgba(74, 222, 128, 0.4); color: #BBF7D0;
}
.result-text--warn { background: rgba(217, 119, 6, 0.12); border-color: rgba(251, 191, 36, 0.4); color: #FDE68A; }
</style>
