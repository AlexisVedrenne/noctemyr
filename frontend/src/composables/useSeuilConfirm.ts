import { ref } from 'vue';
import { useQuasar } from 'quasar';
import SeuilConfirmDialog from 'src/components/seuil/SeuilConfirmDialog.vue';

export interface SeuilConfirmOptions {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** Red button: something is lost. */
  danger?: boolean;
  icon?: string;
}

/**
 * Asks a yes / no question on the "Le Seuil" window base. Call it during `setup`.
 * `open` is true while the question is shown: a `persistent` editor gives it the Escape key
 * (`useEscapeToCancel(..., () => open.value)`).
 */
export function useSeuilConfirm() {
  const $q = useQuasar();
  const open = ref(false);

  function confirm(options: SeuilConfirmOptions): Promise<boolean> {
    open.value = true;
    return new Promise((resolve) => {
      $q.dialog({ component: SeuilConfirmDialog, componentProps: { ...options } })
        .onOk(() => resolve(true))
        .onCancel(() => resolve(false))
        .onDismiss(() => { open.value = false; });
    });
  }

  return { confirm, open };
}
