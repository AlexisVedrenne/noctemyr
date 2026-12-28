import { defineBoot } from '#q-app';
import { Dialog } from 'quasar';
import SWUpdateDialog from 'src/components/SWUpdateDialog.vue';

export default defineBoot(() => {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  document.addEventListener(
    'sw-updated',
    (e: Event) => {
      const registration = (e as CustomEvent<ServiceWorkerRegistration>).detail;
      Dialog.create({
        component: SWUpdateDialog,
        componentProps: { registration },
      });
    },
    { once: true },
  );
});
