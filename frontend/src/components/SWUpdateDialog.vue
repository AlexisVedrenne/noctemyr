<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <div class="seuil-dialog seuil-dialog--narrow" role="dialog" :aria-labelledby="titleId">
      <SeuilDialogHead :title="t('pwa.update.title')" :title-id="titleId" icon="mdi-arrow-up-circle-outline" :closable="false" />
      <div class="seuil-dialog-body">
        <p class="update-message">{{ t('pwa.update.message') }}</p>
        <p class="seuil-dialog-hint">{{ t('pwa.update.hint') }}</p>
      </div>
      <div class="seuil-dialog-foot">
        <q-btn unelevated no-caps icon="mdi-refresh" class="seuil-dialog-ok" :label="t('pwa.update.button')" :loading="loading" @click="doUpdate" />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useDialogPluginComponent } from 'quasar';
import { useI18n } from 'vue-i18n';
import SeuilDialogHead from 'src/components/seuil/SeuilDialogHead.vue';

const props = defineProps<{
  registration: ServiceWorkerRegistration;
}>();

defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide } = useDialogPluginComponent();

const { t } = useI18n();
const titleId = `sw-update-${Math.random().toString(36).slice(2, 8)}`;
const loading = ref(false);

function doUpdate() {
  loading.value = true;

  if (props.registration.waiting) {
    // Reload only after the new SW has taken control — avoids serving a
    // mix of old/new assets between postMessage and the actual activation.
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      window.location.reload();
    }, { once: true });
    props.registration.waiting.postMessage({ type: 'SKIP_WAITING' });
  } else {
    // SW already activated via self.skipWaiting() — safe to reload directly.
    window.location.reload();
  }
}
</script>

<style scoped>
.update-message { margin: 0; line-height: 1.6; }
</style>
