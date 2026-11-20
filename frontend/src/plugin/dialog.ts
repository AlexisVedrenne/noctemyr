import { Dialog } from 'quasar';
import loading from './loading';
import { t } from './i18n';
import type { Component } from 'vue';

function showDialog(
  titre: string,
  message: string,
  labelOk: string,
  fonctionOk: () => Promise<void> | void,
  loadingMessage?: string,
  labelCancel?: string,
  fonctionCancel?: () => Promise<void> | void,
): void {
  const dialogChain = Dialog.create({
    transitionShow: 'slide-down',
    transitionHide: 'slide-up',
    message,
    title: titre,
    // Plain text: messages carry user-typed names (world, campaign...), never HTML.
    html: false,
    cancel: {
      noCaps: true,
      label: labelCancel ?? t('common.cancel'),
      flat: true,
      rounded: true,
    },
    ok: {
      noCaps: true,
      color: 'negative',
      label: labelOk,
      flat: false,
      rounded: true,
    },
  });

  // onOk : Promise ignorée volontairement avec void
  dialogChain.onOk(() => {
    if (loadingMessage) loading.showLoading(loadingMessage);
    void Promise.resolve(fonctionOk()).finally(() => {
      loading.hideLoading();
    });
  });

  dialogChain.onCancel(() => {
    if (fonctionCancel) {
      if (loadingMessage) loading.showLoading(loadingMessage);
      void Promise.resolve(fonctionCancel()).finally(() => {
        loading.hideLoading();
      });
    }
  });
}

function showDialogComponent(
  CustomComponent: Component,
  fonctionOk: () => Promise<void> | void,
  props: Record<string, unknown> = {},
): void {
  const dialogChain = Dialog.create({
    component: CustomComponent,
    componentProps: props,
  });

  dialogChain.onOk(() => {
    void Promise.resolve(fonctionOk());
  });
}

const dialog = {
  showDialog,
  showDialogComponent,
};

export default dialog;
