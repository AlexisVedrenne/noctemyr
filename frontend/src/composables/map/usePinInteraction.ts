import { ref, computed, reactive } from 'vue';
import { MapStore } from 'src/stores/map';
import { MapPinStore } from 'src/stores/mapPin';
import type { MapPinDto } from 'src/interfaces/api/map/mapPinDto';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';

const PIN_HIT_RADIUS = 22;
const PIN_DRAG_THRESHOLD = 5;

export function usePinInteraction(
  getGridSize: () => number,
  getIsMJ: () => boolean,
  getCurrentUserId: () => string | null,
  /** Whether the player's tokens see this point (no vision set up = everything is seen). */
  isSeenByPlayer: (x: number, y: number) => boolean,
  screenToWorld: (clientX: number, clientY: number) => { x: number; y: number },
  getStageId: () => string | null | undefined,
  setSuppressNextClick: (v: boolean) => void,
) {
  const map = MapStore();
  const pinStore = MapPinStore();

  const placingPin = ref(false);
  const pinViewerOpen = ref(false);
  const pinEditorOpen = ref(false);
  const viewingPin = ref<MapPinDto | null>(null);
  const editingPin = ref<MapPinDto | null>(null);
  const pendingPinPos = ref<{ x: number; y: number } | null>(null);
  const pinDrag = reactive({ active: false, pinId: '', x: 0, y: 0 });
  const hoveredPinId = ref<string | null>(null);

  const pins = computed(() => pinStore.getPinsByStage(getStageId()));

  const visiblePins = computed(() => {
    const notPickedUp = pins.value.filter((p) => !p.isPickedUp);
    return getIsMJ()
      ? notPickedUp
      : notPickedUp.filter((p) => p.isVisibleToPlayers);
  });

  function isPinInPlayerVision(pin: MapPinDto): boolean {
    return isSeenByPlayer(pin.posX, pin.posY);
  }

  /** Leaves pin placement (Escape, or the panel reopened). */
  function cancelPlacingPin() {
    placingPin.value = false;
  }

  function hitTestPin(worldX: number, worldY: number): MapPinDto | null {
    for (const pin of visiblePins.value) {
      const r = pin.isClickable
        ? Math.max(PIN_HIT_RADIUS, pin.triggerRadius * getGridSize())
        : PIN_HIT_RADIUS;
      if (Math.hypot(worldX - pin.posX, worldY - pin.posY) <= r) return pin;
    }
    return null;
  }

  function startPinDrag(pin: MapPinDto, e: MouseEvent, worldX: number, worldY: number) {
    const dx = worldX - pin.posX;
    const dy = worldY - pin.posY;
    const startClientX = e.clientX;
    const startClientY = e.clientY;
    let didDrag = false;

    const onMove = (me: MouseEvent) => {
      if (
        !didDrag &&
        Math.hypot(me.clientX - startClientX, me.clientY - startClientY) < PIN_DRAG_THRESHOLD
      )
        return;
      didDrag = true;
      const wp = screenToWorld(me.clientX, me.clientY);
      pinDrag.active = true;
      pinDrag.pinId = pin.id;
      pinDrag.x = wp.x - dx;
      pinDrag.y = wp.y - dy;
    };

    const onUp = () => {
      if (didDrag && map.currentStage?.id) {
        void pinStore.movePinPosition(pin.id, map.currentStage.id, pinDrag.x, pinDrag.y);
      }
      pinDrag.active = false;
      pinDrag.pinId = '';
      setSuppressNextClick(didDrag);
      window.removeEventListener('mousemove', onMove);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp, { once: true });
  }

  /**
   * Hidden pins are not in the player's browser: the server is told what they did (a token moved, a
   * click on the map) and answers with the pins just found, if any.
   */
  async function findHiddenPins(found: { tokenId: string } | { x: number; y: number }) {
    const stageId = getStageId();
    if (!stageId || getIsMJ()) return;
    const onClick = 'x' in found;
    if (onClick && !isSeenByPlayer(found.x, found.y)) return;
    const pin = (await pinStore.revealPins(stageId, found)).find((p) => !onClick || isPinInPlayerVision(p));
    if (!pin || getStageId() !== stageId) return;
    viewingPin.value = pin;
    pinViewerOpen.value = true;
  }

  function checkPinProximity(tokenId: string, tokenX: number, tokenY: number) {
    const stageId = getStageId();
    if (!stageId) return;
    void findHiddenPins({ tokenId });
    const approachPins = pinStore.getPinsByStage(stageId).filter((p) => p.triggerOnApproach);
    for (const pin of approachPins) {
      if (!pinStore.shouldTrigger(pin)) continue;
      const radiusPx = pin.triggerRadius * getGridSize();
      if (Math.hypot(tokenX - pin.posX, tokenY - pin.posY) <= radiusPx) {
        void pinStore.logTrigger(pin.id);
        viewingPin.value = pin;
        pinViewerOpen.value = true;
      }
    }
  }

  function onPinClick(pin: MapPinDto) {
    if (!getIsMJ() && !isPinInPlayerVision(pin)) {
      notify.infoNotify(t('game.pinsPanel.tooFar'));
      return;
    }
    viewingPin.value = pin;
    pinViewerOpen.value = true;
  }

  function onPinEdit(pin: MapPinDto) {
    editingPin.value = pin;
    pendingPinPos.value = null;
    pinEditorOpen.value = true;
  }

  function onPinCreated(pin: MapPinDto) {
    pendingPinPos.value = null;
    viewingPin.value = pin;
  }

  function onPinUpdated() {
    editingPin.value = null;
  }

  return {
    pins,
    visiblePins,
    placingPin,
    pinViewerOpen,
    pinEditorOpen,
    viewingPin,
    editingPin,
    pendingPinPos,
    pinDrag,
    hoveredPinId,
    hitTestPin,
    startPinDrag,
    checkPinProximity,
    findHiddenPins,
    onPinClick,
    onPinEdit,
    onPinCreated,
    onPinUpdated,
    isPinInPlayerVision,
    cancelPlacingPin,
  };
}
