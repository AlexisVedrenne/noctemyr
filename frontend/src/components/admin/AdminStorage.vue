<template>
  <!-- Space of each account, and what is left on the disk -->
  <section v-if="settings" class="sto" :aria-labelledby="titleId">
    <div class="sto-text">
      <h2 :id="titleId" class="sto-title">{{ t('admin.storage.title') }}</h2>
      <p>{{ t('admin.storage.desc') }}</p>
      <p v-if="disk">
        {{ t('admin.storage.instance', { used: humanSize(disk.usedBytes), free: humanSize(disk.freeBytes) }) }}
      </p>
      <p v-if="disk && disk.freeBytes < disk.reserveBytes" class="sto-warn" role="status">
        <q-icon name="mdi-alert-outline" size="16px" />
        <span>{{ t('admin.storage.diskFull', { reserve: humanSize(disk.reserveBytes) }) }}</span>
      </p>
      <p v-if="error" class="sto-error" role="alert">{{ error }}</p>
    </div>
    <q-form class="sto-form" @submit="save">
      <StorageLimitInput v-model="limit" :label="t('admin.storage.limit')" class="sto-input" />
      <q-btn
        type="submit"
        flat no-caps
        color="primary"
        :label="t('common.save')"
        :disable="limit === null || limit === settings.accountStorageLimitMb"
        :loading="saving"
      />
    </q-form>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { AdminStore } from 'src/stores/admin';
import { apiErrorMessage } from 'src/plugin/apiError';
import { humanSize } from 'src/utils/mediaFile';
import StorageLimitInput from './StorageLimitInput.vue';
import type { InstanceStorageDto } from 'src/interfaces/api/storage/storageDto';

/** Space per account on this instance (admin page, "Accounts" tab). The settings are loaded by AdminRegistration. */
const { t } = useI18n();
const adminStore = AdminStore();
const titleId = `sto-${Math.random().toString(36).slice(2, 8)}`;

const settings = computed(() => adminStore.settings);
const disk = ref<InstanceStorageDto | null>(null);
const limit = ref<number | null>(null);
const saving = ref(false);
const error = ref('');

// Also set by the server when open registration is turned on.
watch(() => settings.value?.accountStorageLimitMb, (mb) => { limit.value = mb ?? null; }, { immediate: true });

async function save() {
  if (limit.value === null) return;
  saving.value = true;
  error.value = '';
  try {
    await adminStore.updateSettings({ accountStorageLimitMb: limit.value });
  } catch (e: unknown) {
    error.value = apiErrorMessage(e);
  } finally {
    saving.value = false;
  }
}

onMounted(async () => {
  try {
    disk.value = await adminStore.fetchStorage();
  } catch (e: unknown) {
    error.value = apiErrorMessage(e);
  }
});
</script>

<style scoped>
.sto {
  display: flex; align-items: center; justify-content: space-between; gap: 16px;
  margin-bottom: 24px; padding: 12px 16px; border-radius: 6px;
  background: rgba(10, 22, 48, 0.6); border: 1px solid var(--line-soft);
}
.sto-text { min-width: 0; }
.sto-text p { margin: 2px 0 0; font-size: 0.8125rem; line-height: 1.5; color: var(--ink-muted); }
.sto-title { margin: 0; font-family: var(--font-display); font-size: 1.15rem; font-weight: 400; line-height: 1.4; color: var(--ink); }
.sto-text .sto-warn { display: flex; align-items: flex-start; gap: 8px; color: #FBBF24; }
.sto-warn .q-icon { margin-top: 2px; flex-shrink: 0; }
.sto-text .sto-error { color: #FCA5A5; }
.sto-form { flex: none; display: flex; align-items: flex-start; gap: 8px; }
.sto-form .q-btn { min-height: 40px; }
.sto-input { width: 190px; }

@media (max-width: 760px) {
  .sto { flex-direction: column; align-items: stretch; }
  .sto-input { flex: 1; width: auto; }
}
</style>
