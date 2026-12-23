import { ref, computed } from 'vue';
import { api } from 'src/boot/axios';
import notify from 'src/plugin/notify';
import { apiErrorMessage } from 'src/plugin/apiError';
import { useQuasar } from 'quasar';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import { t } from 'src/plugin/i18n';
import { MapStore } from 'src/stores/map';
import { CampaignStore } from 'src/stores/campaign';
import { TokenStore } from 'src/stores/token';
import type { StagePortalDto } from 'src/interfaces/api/map/stagePortalDto';

export const PORTAL_ICON_OPTIONS = [
  { value: 'mdi-elevator', label: 'Ascenseur' },
  { value: 'mdi-stairs-up', label: 'Escalier montant' },
  { value: 'mdi-stairs-down', label: 'Escalier descendant' },
  { value: 'mdi-gate', label: 'Portail' },
  { value: 'mdi-arrow-right-circle', label: 'Passage' },
];

export function usePortalManagement(
  getPan: () => { x: number; y: number },
  getScale: () => number,
  getIsMJ: () => boolean,
  getCampaignStatus: () => string,
  getContainerRef: () => HTMLElement | null,
) {
  const $q = useQuasar();
  const map = MapStore();
  const campaign = CampaignStore();
  const tokenStore = TokenStore();

  const addingPortal = ref(false);
  const portalDialog = ref(false);
  const editingPortal = ref<StagePortalDto | null>(null);
  const draggingPortalId = ref<string | null>(null);
  const draggingPortalPos = ref<{ posX: number; posY: number } | null>(null);
  const portalForm = ref({
    posX: 0,
    posY: 0,
    targetStageId: '',
    label: '',
    icon: 'mdi-elevator',
    targetX: 0,
    targetY: 0,
    returnPortalId: '',
  });

  const portalTargetOptions = computed(() => {
    const currentStageId = map.currentStage?.id;
    return map.maps.flatMap((m) =>
      (m.stages ?? [])
        .filter((s) => s.id !== currentStageId)
        .map((s) => ({ id: s.id, label: s.name && s.name !== m.name ? `${m.name} › ${s.name}` : (m.name ?? '') })),
    );
  });

  const portalReturnOptions = computed(() => {
    const targetStage = map.maps
      .flatMap((m) => m.stages ?? [])
      .find((s) => s.id === portalForm.value.targetStageId);
    return (targetStage?.portals ?? []).map((p) => ({ id: p.id, label: p.label || p.id }));
  });

  function onPortalPlacementClick(e: MouseEvent) {
    if (!addingPortal.value || !getIsMJ()) return;
    const el = e.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    const pan = getPan();
    const scale = getScale();
    portalForm.value = {
      posX: (e.clientX - rect.left - pan.x) / scale,
      posY: (e.clientY - rect.top - pan.y) / scale,
      targetStageId: '',
      label: '',
      icon: 'mdi-elevator',
      targetX: 0,
      targetY: 0,
      returnPortalId: '',
    };
    addingPortal.value = false;
    portalDialog.value = true;
  }

  function sanitizePortalPayload<T extends { returnPortalId?: string | null | undefined }>(form: T): Omit<T, 'returnPortalId'> & { returnPortalId: string | null } {
    return { ...form, returnPortalId: form.returnPortalId || null };
  }

  async function onConfirmCreatePortal() {
    const stageId = map.currentStage?.id;
    if (!stageId || !portalForm.value.targetStageId || !portalForm.value.label) return;
    try {
      if (editingPortal.value) {
        await api.put(`map/stage/${stageId}/portals/${editingPortal.value.id}`,
          sanitizePortalPayload({ ...editingPortal.value, ...portalForm.value }),
        );
      } else {
        await api.post(`map/stage/${stageId}/portals`, sanitizePortalPayload(portalForm.value));
      }
      if (campaign.currentCampaignId) await map.fetchAll(campaign.currentCampaignId);
    } catch (e) {
      notify.errorNotify(apiErrorMessage(e));
    }
    editingPortal.value = null;
    portalDialog.value = false;
  }

  function onEditPortal(portal: StagePortalDto) {
    if (!getIsMJ()) return;
    editingPortal.value = portal;
    portalForm.value = {
      posX: portal.posX,
      posY: portal.posY,
      targetStageId: portal.targetStageId,
      label: portal.label ?? '',
      icon: portal.icon,
      targetX: portal.targetX,
      targetY: portal.targetY,
      returnPortalId: portal.returnPortalId ?? '',
    };
    portalDialog.value = true;
  }

  function onDeletePortal(portal: StagePortalDto) {
    const stageId = map.currentStage?.id;
    if (!stageId) return;
    $q.dialog({
      component: ConfirmDeleteDialog,
      componentProps: {
        title: t('game.portal.deleteTitle'),
        message: t('game.portal.deleteMsg', { name: portal.label || t('game.portal.unnamed') }),
        confirmLabel: t('game.portal.deleteBtn'),
      },
    }).onOk(() => {
      void (async () => {
        try {
          await api.delete(`map/stage/${stageId}/portals/${portal.id}`);
          if (campaign.currentCampaignId) await map.fetchAll(campaign.currentCampaignId);
        } catch (e) {
          notify.errorNotify(apiErrorMessage(e));
        }
      })();
    });
  }

  function onPortalPointerDown(e: PointerEvent, portal: StagePortalDto) {
    if (!getIsMJ()) return;
    e.stopPropagation();
    const container = getContainerRef();
    if (!container) return;
    draggingPortalId.value = portal.id;
    draggingPortalPos.value = { posX: portal.posX, posY: portal.posY };

    const onMove = (me: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const pan = getPan();
      const scale = getScale();
      draggingPortalPos.value = {
        posX: (me.clientX - rect.left - pan.x) / scale,
        posY: (me.clientY - rect.top - pan.y) / scale,
      };
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      const stageId = map.currentStage?.id;
      const pos = draggingPortalPos.value;
      draggingPortalId.value = null;
      draggingPortalPos.value = null;
      if (stageId && pos) {
        api
          .put(`map/stage/${stageId}/portals/${portal.id}`, sanitizePortalPayload({ ...portal, ...pos }))
          .then(() => {
            if (campaign.currentCampaignId) void map.fetchAll(campaign.currentCampaignId);
          })
          .catch((e: unknown) => notify.errorNotify(apiErrorMessage(e)));
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp, { once: true });
  }

  function onPortalClick(portal: StagePortalDto) {
    if (getCampaignStatus() === 'Preparation') return;
    const tokenId = tokenStore.selected.tokenId;
    if (!tokenId) {
      notify.infoNotify(t('notify.portal.selectToken'));
      return;
    }
    const stageId = map.currentStage?.id;
    if (!stageId) return;
    void api
      .post(`map/stage/${stageId}/portals/${portal.id}/traverse`, { tokenId })
      .catch((e: unknown) => notify.errorNotify(apiErrorMessage(e)));
  }

  return {
    addingPortal,
    portalDialog,
    editingPortal,
    draggingPortalId,
    draggingPortalPos,
    portalForm,
    portalTargetOptions,
    portalReturnOptions,
    portalIconOptions: PORTAL_ICON_OPTIONS,
    onPortalPlacementClick,
    onConfirmCreatePortal,
    onDeletePortal,
    onPortalPointerDown,
    onPortalClick,
    onEditPortal,
  };
}
