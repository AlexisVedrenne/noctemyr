import { useQuasar } from 'quasar';
import { t } from 'src/plugin/i18n';
import loading from 'src/plugin/loading';
import { CampaignStore } from 'src/stores/campaign';
import { useAmbianceSound } from 'src/ambiances/useAmbianceSound';
import CampaignSettingsDialog from 'src/components/campaign/CampaignSettingsDialog.vue';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';

/**
 * What a GM does on a campaign outside the game: its settings (name, description,
 * cover, ambiance… — there is no separate "edit" form anymore) and its deletion.
 */
export function useCampaignActions() {
  // Called during a component's setup: $q is that app's Quasar (dialogs included).
  const $q = useQuasar();
  const campaignStore = CampaignStore();
  const { play } = useAmbianceSound();

  /** Opens the settings; closed in any way, the list is read again (ambiance, status…). */
  async function openSettings(id: string): Promise<void> {
    play('tick');
    // The dialog reads the campaign from the store, as in the game.
    await campaignStore.fetch(id);
    if (campaignStore.currentCampaignId !== id) return;
    $q.dialog({ component: CampaignSettingsDialog, componentProps: { campaignId: id } })
      .onDismiss(() => { void campaignStore.fetchAll(); });
  }

  /** A campaign takes its maps, characters, journal, chat and fights with it: say so, type the name. */
  function removeCampaign(id: string, name: string): void {
    $q.dialog({
      component: ConfirmDeleteDialog,
      componentProps: {
        title: t('campaign.card.deleteTitle'),
        message: t('campaign.card.deleteMsg', { name }),
        confirmLabel: t('campaign.card.deleteBtn'),
        consequences: [t('campaign.card.deleteContent')],
        confirmName: name,
      },
    }).onOk(() => {
      loading.showLoading(t('campaign.card.deletingMsg', { name }));
      void campaignStore.deleteCampaign(id).finally(() => {
        loading.hideLoading();
        void campaignStore.fetchAll();
      });
    });
  }

  return { openSettings, removeCampaign };
}
