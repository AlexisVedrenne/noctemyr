<template>
  <q-dialog ref="dialogRef" persistent @hide="onDialogHide">
    <div class="sw-update-dialog">
      <div class="header-bar" />

      <div class="dialog-header">
        <div class="header-icon">
          <q-icon name="mdi-arrow-up-circle-outline" size="16px" />
        </div>
        <div class="header-title">Mise à jour disponible</div>
      </div>

      <div class="dialog-body">
        <div class="update-icon-wrap">
          <q-icon name="mdi-update" size="48px" class="update-icon" />
        </div>
        <p class="update-message">
          Une nouvelle version de <strong>Noctaris</strong> est disponible.
        </p>
        <p class="update-sub">
          Cliquez sur "Mettre à jour" pour appliquer les changements et recharger l'application.
        </p>
      </div>

      <div class="dialog-footer">
        <q-btn
          unelevated no-caps
          icon="mdi-refresh"
          label="Mettre à jour"
          :loading="loading"
          class="btn-submit"
          @click="doUpdate"
        />
      </div>
    </div>
  </q-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useDialogPluginComponent } from 'quasar';

const props = defineProps<{
  registration: ServiceWorkerRegistration;
}>();

defineEmits([...useDialogPluginComponent.emits]);
const { dialogRef, onDialogHide } = useDialogPluginComponent();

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

<style scoped lang="scss">
.sw-update-dialog {
  width: 420px;
  max-width: 96vw;
  display: flex;
  flex-direction: column;
  background: rgba(20, 17, 56, 0.92);
  backdrop-filter: blur(24px) saturate(1.5);
  -webkit-backdrop-filter: blur(24px) saturate(1.5);
  border: 1px solid rgba(167, 139, 250, 0.18);
  border-radius: 20px;
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.52),
    0 0 0 1px rgba(255, 255, 255, 0.06),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
  overflow: hidden;
  color: #eef2ff;
}

.header-bar {
  height: 3px;
  background: linear-gradient(90deg, #6366f1 0%, #a78bfa 55%, #f59e0b 100%);
  flex-shrink: 0;
}

.dialog-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 16px 20px;
  background: rgba(99, 102, 241, 0.08);
  border-bottom: 1px solid rgba(167, 139, 250, 0.12);
  flex-shrink: 0;
}

.header-icon {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: rgba(99, 102, 241, 0.15);
  border: 1px solid rgba(167, 139, 250, 0.2);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #a78bfa;
}

.header-title {
  flex: 1;
  font-family: 'Gloock', serif;
  font-size: 1rem;
  color: #eef2ff;
}

.dialog-body {
  padding: 28px 24px 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  text-align: center;
}

.update-icon-wrap {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: rgba(99, 102, 241, 0.12);
  border: 1px solid rgba(167, 139, 250, 0.20);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 4px;
}

.update-icon {
  color: #a78bfa;
  animation: spin-slow 4s linear infinite;
}

@keyframes spin-slow {
  from { transform: rotate(0deg); }
  to   { transform: rotate(360deg); }
}

.update-message {
  font-size: 15px;
  color: #eef2ff;
  font-family: 'Inter', sans-serif;
  margin: 0;

  strong {
    background: linear-gradient(135deg, #6366f1 0%, #a78bfa 50%, #f59e0b 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
  }
}

.update-sub {
  font-size: 13px;
  color: rgba(165, 180, 252, 0.55);
  font-family: 'Inter', sans-serif;
  line-height: 1.5;
  margin: 0;
}

.dialog-footer {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px 24px 20px;
  flex-shrink: 0;
}

.btn-submit {
  background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%) !important;
  color: #fff !important;
  font-size: 14px !important;
  font-weight: 600 !important;
  padding: 8px 28px !important;
  border-radius: 8px !important;
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.4) !important;

  &:hover:not([disabled]) {
    box-shadow: 0 6px 18px rgba(99, 102, 241, 0.55) !important;
    transform: translateY(-1px);
  }
}
</style>
