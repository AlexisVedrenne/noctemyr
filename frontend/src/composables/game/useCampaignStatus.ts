import { computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { CampaignStore } from 'src/stores/campaign';
import notify from 'src/plugin/notify';

/**
 * Current campaign status (Preparation / Active / Paused / Ended), its toolbar color and label.
 * With `announce`, players get a toast when the GM pauses or resumes the game (preparation and
 * end have their own full screen).
 */
export function useCampaignStatus(announce?: { isMJ: () => boolean; isReady: () => boolean }) {
  const campaign = CampaignStore();
  const { t } = useI18n();

  const campaignStatus = computed(() => campaign.currentCampaign?.status ?? 'Preparation');
  const statusColor = computed(() => {
    switch (campaignStatus.value) {
      case 'Active': return 'positive';
      case 'Paused': return 'warning';
      case 'Ended': return 'grey';
      default: return 'blue-grey';
    }
  });
  const campaignStatusLabel = computed(() => {
    switch (campaignStatus.value) {
      case 'Preparation': return t('campaign.card.statusPrep');
      case 'Active': return t('campaign.card.statusActive');
      case 'Paused': return t('campaign.card.statusPaused');
      case 'Ended': return t('campaign.card.statusEnded');
      default: return campaignStatus.value;
    }
  });
  if (announce) {
    watch(campaignStatus, (status, previous) => {
      if (announce.isMJ() || !announce.isReady() || status === previous) return;
      if (status === 'Paused') notify.infoNotify(t('game.status.pausedToast'));
      else if (status === 'Active') notify.infoNotify(t(previous === 'Paused' ? 'game.status.resumedToast' : 'game.status.startedToast'));
    });
  }

  async function changeStatus(status: string) {
    if (!campaign.currentCampaignId) return;
    await campaign.updateStatus(campaign.currentCampaignId, status);
  }

  return { campaignStatus, statusColor, campaignStatusLabel, changeStatus };
}
