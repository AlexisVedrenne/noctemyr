import { useQuasar } from 'quasar';
import { useI18n } from 'vue-i18n';
import loading from 'src/plugin/loading';
import { WorldStore } from 'src/stores/world';
import { CampaignStore } from 'src/stores/campaign';
import type { WorldDto } from 'src/interfaces/api/world/worldDto';
import { useAmbianceSound } from 'src/ambiances/useAmbianceSound';
import WorldForm from 'src/components/form/world/WorldForm.vue';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';

/**
 * What a world's owner does on it outside the game: create one, edit it (name,
 * description, cover) and delete it. Must be called during a component's setup.
 */
export function useWorldActions() {
  const $q = useQuasar();
  const { t } = useI18n();
  const worldStore = WorldStore();
  const campaignStore = CampaignStore();
  const { play } = useAmbianceSound();

  /** `done` runs once the world is created (the list is already read again). */
  function createWorld(done?: () => void): void {
    play('tick');
    $q.dialog({ component: WorldForm }).onOk(() => done?.());
  }

  /** Name and description are both in the form: the update never empties a field. */
  function editWorld(world: WorldDto, done?: () => void): void {
    play('tick');
    $q.dialog({ component: WorldForm, componentProps: { world, mode: 'edit' } }).onOk(() => done?.());
  }

  /** A world takes its campaigns and its lore with it (cascade): say so, type its name. */
  function removeWorld(id: string, name: string, done?: () => void): void {
    play('tick');
    const campaigns = campaignStore.ownedCampaigns.filter((c) => (c.worldId ?? c.world?.id) === id).length;
    $q.dialog({
      component: ConfirmDeleteDialog,
      componentProps: {
        title: t('world.card.deleteTitle'),
        message: t('world.card.deleteMsg', { name }),
        confirmLabel: t('world.card.deleteBtn'),
        consequences: [
          ...(campaigns ? [t('world.card.deleteCampaigns', campaigns)] : []),
          t('world.card.deleteLore'),
        ],
        confirmName: name,
      },
    }).onOk(() => {
      loading.showLoading(t('world.card.deletingMsg', { name }));
      void worldStore.deleteWorld(id).finally(() => {
        loading.hideLoading();
        void campaignStore.fetchAll();
        done?.();
      });
    });
  }

  return { createWorld, editWorld, removeWorld };
}
