<template>
  <!-- Who can create an account on this instance -->
  <section class="reg" :aria-labelledby="titleId">
    <div class="reg-text">
      <h2 :id="titleId" class="reg-title">{{ t('admin.registration.title') }}</h2>
      <p v-if="error" class="reg-error" role="alert">{{ error }}</p>
      <template v-else-if="settings">
        <p>{{ settings.openRegistration ? t('admin.registration.on') : t('admin.registration.off') }}</p>
        <p v-if="!settings.mailConfigured" class="reg-warn">
          <q-icon name="mdi-email-off-outline" size="16px" />
          <span>{{ settings.openRegistration ? t('admin.registration.mailLost') : t('admin.registration.noMail') }}</span>
        </p>
      </template>
    </div>
    <q-btn v-if="!settings && error" flat no-caps icon="mdi-refresh" :label="t('admin.gameSystems.retry')" @click="load" />
    <!-- Without a mail server it cannot be turned on; turning it off always works -->
    <q-toggle
      v-else
      :model-value="settings?.openRegistration ?? false"
      :disable="!settings || saving || (!settings.mailConfigured && !settings.openRegistration)"
      :aria-label="t('admin.registration.title')"
      dark
      color="primary"
      @update:model-value="save"
    />
  </section>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { AdminStore } from 'src/stores/admin';
import { apiErrorMessage } from 'src/plugin/apiError';
import type { InstanceSettingsDto } from 'src/interfaces/api/admin/adminDto';

/** Open registration of the instance (admin page, "Accounts" tab). */
const { t } = useI18n();
const adminStore = AdminStore();
const titleId = `reg-${Math.random().toString(36).slice(2, 8)}`;

const settings = ref<InstanceSettingsDto | null>(null);
const saving = ref(false);
const error = ref('');

async function load() {
  error.value = '';
  try {
    settings.value = await adminStore.fetchSettings();
  } catch (e: unknown) {
    error.value = apiErrorMessage(e);
  }
}

// The switch only moves once the server agreed.
async function save(openRegistration: boolean) {
  saving.value = true;
  error.value = '';
  try {
    settings.value = await adminStore.updateSettings({ openRegistration });
  } catch (e: unknown) {
    error.value = apiErrorMessage(e);
  } finally {
    saving.value = false;
  }
}

onMounted(load);
</script>

<style scoped>
.reg {
  display: flex; align-items: center; justify-content: space-between; gap: 16px;
  margin-bottom: 24px; padding: 12px 16px; border-radius: 6px;
  background: rgba(10, 22, 48, 0.6); border: 1px solid var(--line-soft);
}
.reg-text { min-width: 0; }
.reg-text p { margin: 2px 0 0; font-size: 0.8125rem; line-height: 1.5; color: var(--ink-muted); }
.reg-title { margin: 0; font-family: var(--font-display); font-size: 1.15rem; font-weight: 400; line-height: 1.4; color: var(--ink); }
.reg-text .reg-warn { display: flex; align-items: flex-start; gap: 8px; color: #FBBF24; }
.reg-warn .q-icon { margin-top: 2px; flex-shrink: 0; }
.reg-text .reg-error { color: #FCA5A5; }
</style>
