import { reactive } from 'vue';
import type { Ref } from 'vue';
import { MapStore } from 'src/stores/map';
import { TokenStore } from 'src/stores/token';
import { CharacterStore } from 'src/stores/character';
import { ExplorationHistoryStore } from 'src/stores/explorationHistory';
import { CampaignStore } from 'src/stores/campaign';
import { useCampaignPermissions } from 'src/composables/game/useCampaignPermissions';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';
import { useQuasar } from 'quasar';
import ConfirmDeleteDialog from 'src/components/form/ConfirmDeleteDialog.vue';
import { tokenLabel } from 'src/utils/tokenLabel';
import CharacterSheetDialog from 'src/components/game/sheet/CharacterSheetDialog.vue';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { WallDto } from 'src/interfaces/api/map/wallDto';
import { tokenMovementBlocked, clampMovementToWall, wallsInteriorIntersectAABB, wallsInsideAABB, movesDeeperIntoAnyWall } from 'src/pixi/wallCollision';

// Returns the first grid position strictly in the given direction from pos.
// dir > 0 → next cell boundary to the right/down; dir < 0 → to the left/up.
function nextGridInDir(pos: number, dir: number, g: number): number {
  if (dir > 0) return (Math.floor(pos / g) + 1) * g;
  if (dir < 0) return (Math.ceil(pos / g) - 1) * g;
  return Math.round(pos / g) * g;
}

export interface PixiStageApi {
  showTokenHover: (x: number, y: number, w: number, h: number, gridSize: number) => void;
  hideTokenHover: () => void;
  showTokenGhost: (x: number, y: number, w: number, h: number, gridSize: number) => void;
  saveExplorationManual: () => Promise<void>;
  clearCharacterExploration: (characterId: string) => void;
  resetFog: () => void;
  setWallsDirect: (walls: WallDto[], selectedWallId: string | null) => void;
}

export function useTokenInteraction(
  getIsMJ: () => boolean,
  getCurrentUserId: () => string | null,
  getTokens: () => TokenDto[],
  getVisibleTokenIds: () => Set<string>,
  getGridSize: () => number,
  snapToGrid: (x: number, y: number) => { x: number; y: number },
  clampToStage: (x: number, y: number, w: number, h: number) => { x: number; y: number },
  screenToWorld: (clientX: number, clientY: number) => { x: number; y: number },
  pixiStageRef: Ref<PixiStageApi | null>,
  checkPinProximity: (tokenId: string, x: number, y: number) => void,
  setSuppressNextClick: (v: boolean) => void,
  getWalls: () => WallDto[] = () => [],
  getCampaignStatus: () => string = () => 'Active',
  getSnapEnabled: () => boolean = () => true,
  onPlayerDropped?: (x: number, y: number, wCells: number, hCells: number) => void,
) {
  // Called during the game page's setup: Quasar's dialog plugin through useQuasar.
  const $q = useQuasar();
  const map = MapStore();
  const tokenStore = TokenStore();
  const characterStore = CharacterStore();
  const explorationHistoryStore = ExplorationHistoryStore();
  const campaignStore = CampaignStore();

  const { canMoveTokens } = useCampaignPermissions();
  const tokenDrag = reactive({ active: false, tokenId: '', dx: 0, dy: 0 });
  let keyboardMoveTimeout: ReturnType<typeof setTimeout> | null = null;

  // Players are told (once in a while) why their token does not move.
  let lastMovesOffNotice = 0;
  function playerMovesOff(): boolean {
    if (getIsMJ() || canMoveTokens()) return false;
    const now = Date.now();
    if (now - lastMovesOffNotice > 4000) {
      lastMovesOffNotice = now;
      notify.infoNotify(t('game.token.movesDisabled'));
    }
    return true;
  }

  function isOwnerOf(t: TokenDto): boolean {
    return getIsMJ() || t.character?.owner?.id === getCurrentUserId();
  }

  function hitTestToken(worldX: number, worldY: number): TokenDto | null {
    if (!map.currentStage?.id) return null;
    const list = [...getTokens()].reverse();
    for (const t of list) {
      if (!getVisibleTokenIds().has(t.id)) continue;
      const w = (t.character.tokenWidthCells ?? 1) * getGridSize();
      const h = (t.character.tokenHeightCells ?? 1) * getGridSize();
      if (
        worldX >= t.positionX &&
        worldX < t.positionX + w &&
        worldY >= t.positionY &&
        worldY < t.positionY + h
      )
        return t;
    }
    return null;
  }

  function startTokenDrag(t: TokenDto, e: MouseEvent, worldX: number, worldY: number) {
    if (!getIsMJ() && getCampaignStatus() !== 'Active') return;
    if (!isOwnerOf(t)) return;
    if (playerMovesOff()) return;
    tokenDrag.active = true;
    tokenDrag.tokenId = t.id;
    tokenDrag.dx = worldX - t.positionX;
    tokenDrag.dy = worldY - t.positionY;
    let didDrag = false;

    const wCells = t.character.tokenWidthCells ?? 1;
    const hCells = t.character.tokenHeightCells ?? 1;
    let ghostX = t.positionX;
    let ghostY = t.positionY;

    if (getIsMJ()) {
      // MJ: instant drag, no wall constraint, no speed limit.
      const onMove = (me: MouseEvent) => {
        if (!tokenDrag.active) return;
        didDrag = true;
        const wp = screenToWorld(me.clientX, me.clientY);
        const { x, y } = snapToGrid(wp.x - tokenDrag.dx, wp.y - tokenDrag.dy);
        const clamped = clampToStage(x, y, wCells, hCells);
        ghostX = clamped.x;
        ghostY = clamped.y;
        pixiStageRef.value?.showTokenGhost(ghostX, ghostY, wCells, hCells, getGridSize());
      };
      const cleanup = () => {
        tokenDrag.active = false;
        tokenDrag.tokenId = '';
        pixiStageRef.value?.hideTokenHover();
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        window.removeEventListener('keydown', onEscape);
      };
      const onUp = () => {
        if (!tokenDrag.active) return;
        setSuppressNextClick(didDrag);
        if (didDrag) {
          handleMove({ tokenId: t.id, x: ghostX, y: ghostY });
          void handleMoveFinal({ tokenId: t.id, x: ghostX, y: ghostY });
        }
        cleanup();
      };
      const onEscape = (ke: KeyboardEvent) => {
        if (ke.key !== 'Escape') return;
        setSuppressNextClick(false);
        cleanup();
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp, { once: true });
      window.addEventListener('keydown', onEscape, { once: true });
    } else {
      // Player: instant drag with wall collision — same feel as MJ but blocked by walls.
      // Clamp from the token's ORIGIN each frame (not from previous ghost position) so the
      // ghost cannot route around wall endpoints across multiple frames.
      const originX = t.positionX;
      const originY = t.positionY;
      // Walls the token already straddles (a door closed on it): it may move along them or leave.
      const straddled = new Set(wallsInsideAABB(originX, originY, wCells, hCells, getGridSize(), getWalls()));
      const onMove = (me: MouseEvent) => {
        if (!tokenDrag.active) return;
        didDrag = true;
        const wp = screenToWorld(me.clientX, me.clientY);
        const g = getGridSize();
        const rawX = wp.x - tokenDrag.dx, rawY = wp.y - tokenDrag.dy;
        const snapped = snapToGrid(rawX, rawY);
        // An axis moved by less than half a cell keeps the token's own coordinate: a token resting
        // against a wall off the grid slides along it (the grid cell would be the wall's other side).
        const x = Math.abs(rawX - originX) < g / 2 ? originX : snapped.x;
        const y = Math.abs(rawY - originY) < g / 2 ? originY : snapped.y;
        const clamped = clampToStage(x, y, wCells, hCells);
        const walls = getWalls();
        const moved = clampMovementToWall(originX, originY, clamped.x, clamped.y, wCells, hCells, g, walls);
        if (!wallsInteriorIntersectAABB(moved.x, moved.y, wCells, hCells, g, walls, undefined, straddled)) {
          ghostX = moved.x;
          ghostY = moved.y;
          pixiStageRef.value?.showTokenGhost(ghostX, ghostY, wCells, hCells, getGridSize());
        }
      };
      const cleanup = () => {
        tokenDrag.active = false;
        tokenDrag.tokenId = '';
        pixiStageRef.value?.hideTokenHover();
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        window.removeEventListener('keydown', onEscape);
      };
      const onUp = () => {
        if (!tokenDrag.active) return;
        setSuppressNextClick(didDrag);
        if (didDrag) {
          handleMove({ tokenId: t.id, x: ghostX, y: ghostY });
          void handleMoveFinal({ tokenId: t.id, x: ghostX, y: ghostY });
          onPlayerDropped?.(ghostX, ghostY, wCells, hCells);
        }
        cleanup();
      };
      const onEscape = (ke: KeyboardEvent) => {
        if (ke.key !== 'Escape') return;
        setSuppressNextClick(false);
        cleanup();
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp, { once: true });
      window.addEventListener('keydown', onEscape, { once: true });
    }
  }

  function handleSelect(id: string) {
    if (map.currentStage?.id) tokenStore.select(map.currentStage.id, id);
  }

  function handleMove(payload: { tokenId: string; x: number; y: number }) {
    const stageId = map.currentStage?.id;
    if (!stageId) return;
    tokenStore.updateTokenPosition(stageId, payload.tokenId, payload.x, payload.y);
    tokenStore.scheduleUpdate(stageId, payload.tokenId);
  }

  /**
   * Takes a token off the map (GM only, the server refuses players), after a confirmation.
   * The character's exploration of this stage is forgotten only when it has no token left here.
   */
  function handleDelete(tokenId: string): Promise<void> {
    const stageId = map.currentStage?.id;
    const token = getTokens().find((tk) => tk.id === tokenId);
    if (!stageId || !token || !getIsMJ()) return Promise.resolve();
    const name = tokenLabel(token, getTokens());
    return new Promise((resolve) => {
      $q.dialog({
        component: ConfirmDeleteDialog,
        componentProps: {
          title: t('game.token.deleteTitle'),
          message: t('game.token.deleteMsg', { name }),
          confirmLabel: t('game.token.deleteBtn'),
          consequences: [t('game.token.deleteConditions')],
        },
      }).onOk(() => {
        void (async () => {
          const characterId = token.character?.id;
          await tokenStore.deleteToken(stageId, tokenId);
          const stillHere = getTokens().some((tk) => tk.id !== tokenId && tk.character?.id === characterId);
          if (characterId && !stillHere) {
            pixiStageRef.value?.clearCharacterExploration(characterId);
            await explorationHistoryStore.forgetExploration(characterId, stageId);
          }
          resolve();
        })();
      }).onCancel(() => resolve());
    });
  }

  async function handleMoveFinal(payload: { tokenId: string; x: number; y: number }) {
    if (!map.currentStage?.id) return;
    tokenStore.updateTokenPosition(map.currentStage.id, payload.tokenId, payload.x, payload.y);
    // Refused: the store put the token back where the server has it.
    if (!(await tokenStore.updateTokenNow(map.currentStage.id, payload.tokenId))) return;
    await pixiStageRef.value?.saveExplorationManual();
    if (!getIsMJ()) {
      const token = getTokens().find((t) => t.id === payload.tokenId);
      if (token?.character?.owner?.id === getCurrentUserId()) {
        checkPinProximity(payload.tokenId, payload.x, payload.y);
      }
    }
  }

  async function onDrop(
    e: DragEvent,
    snapToGridFn: (x: number, y: number) => { x: number; y: number },
    getScale: () => number,
  ) {
    try {
      const dt = e.dataTransfer;
      if (!dt) return;
      const data = dt.getData('application/x-noctaris-character');
      if (!data) return;
      const { id } = JSON.parse(data) as { id: string };
      const stageEl = e.currentTarget as HTMLElement;
      const rect = stageEl.getBoundingClientRect();
      const { x, y } = snapToGridFn(
        (e.clientX - rect.left) / getScale(),
        (e.clientY - rect.top) / getScale(),
      );
      const stage = map.currentStage;
      const character = characterStore.getCharacters.find((c) => c.id === id);
      if (!stage || !character) return;
      await tokenStore.createToken(character.id, stage.id, { positionX: x, positionY: y, rotation: 0 });
    } catch (err) {
      console.error(err);
    }
  }

  function moveSelectedTokenBy(dxCells: number, dyCells: number) {
    if (!getIsMJ() && getCampaignStatus() !== 'Active') return;
    const id = tokenStore.selected.tokenId;
    if (!id) return;
    const t = getTokens().find((tk) => tk.id === id);
    if (!t || !isOwnerOf(t)) return;
    if (playerMovesOff()) return;
    const wCells = t.character.tokenWidthCells ?? 1;
    const hCells = t.character.tokenHeightCells ?? 1;
    const g = getGridSize();
    const snapEnabled = getSnapEnabled();

    let baseX: number, baseY: number, rawX: number, rawY: number, isOnGrid: boolean;

    if (snapEnabled) {
      const snapped = snapToGrid(t.positionX, t.positionY);
      const isOnGridX = Math.abs(t.positionX - snapped.x) <= 1;
      const isOnGridY = Math.abs(t.positionY - snapped.y) <= 1;
      isOnGrid = isOnGridX && isOnGridY;
      // Collision base: where the token really is. The grid cell (rounded towards top-left) of a
      // token resting against a wall from below or from the right is on the wall's other side:
      // starting from it, every move away "crossed" the wall and the token was stuck.
      baseX = t.positionX;
      baseY = t.positionY;
      // Target: nearest grid cell in the movement direction from the ACTUAL position.
      // Using snapped.x + dxCells*g would jump an extra cell when token is off-grid
      // (e.g. positionX=50, snapped=100, target would be 200 instead of 100).
      rawX = dxCells !== 0 ? nextGridInDir(t.positionX, dxCells, g) : baseX;
      rawY = dyCells !== 0 ? nextGridInDir(t.positionY, dyCells, g) : baseY;
    } else {
      // No snap: move by exactly one cell from current position, no alignment.
      isOnGrid = true; // always allow wall sliding
      baseX = t.positionX;
      baseY = t.positionY;
      rawX = dxCells !== 0 ? t.positionX + dxCells * g : t.positionX;
      rawY = dyCells !== 0 ? t.positionY + dyCells * g : t.positionY;
    }

    const target = clampToStage(rawX, rawY, wCells, hCells);
    // A wall already through the token (door closed on it): never deeper, from its real position.
    if (movesDeeperIntoAnyWall(t.positionX, t.positionY, target.x, target.y, wCells, hCells, g, getWalls())) return;
    // Also block if the destination cell itself contains a wall (catches inter-cell walls
    // not detected by the path check when base==target). Walls the token already straddles do
    // not count: it may move along them or leave them (the path check stops it going through).
    const straddled = new Set(wallsInsideAABB(t.positionX, t.positionY, wCells, hCells, g, getWalls()));
    const destHasWall = wallsInteriorIntersectAABB(target.x, target.y, wCells, hCells, g, getWalls(), undefined, straddled);
    if (tokenMovementBlocked(baseX, baseY, target.x, target.y, wCells, hCells, g, getWalls()) || destHasWall) {
      // Slide flush against the wall when starting from a grid-aligned position.
      // isOnGrid guard prevents re-sliding when token is already at a sub-grid wall position.
      if (isOnGrid) {
        const slideTo = clampMovementToWall(baseX, baseY, target.x, target.y, wCells, hCells, g, getWalls());
        const movedEnough = Math.abs(slideTo.x - baseX) > 2 || Math.abs(slideTo.y - baseY) > 2;
        const noWallInside = !wallsInteriorIntersectAABB(slideTo.x, slideTo.y, wCells, hCells, g, getWalls(), undefined, straddled);
        if (movedEnough && noWallInside) {
          handleMove({ tokenId: t.id, x: slideTo.x, y: slideTo.y });
          if (!getIsMJ()) onPlayerDropped?.(slideTo.x, slideTo.y, wCells, hCells);
          if (keyboardMoveTimeout) clearTimeout(keyboardMoveTimeout);
          keyboardMoveTimeout = setTimeout(() => {
            const t2 = getTokens().find((tk) => tk.id === id);
            if (t2) void handleMoveFinal({ tokenId: id, x: t2.positionX, y: t2.positionY });
          }, 500);
        }
      }
      return;
    }
    handleMove({ tokenId: t.id, x: target.x, y: target.y });
    if (!getIsMJ()) onPlayerDropped?.(target.x, target.y, wCells, hCells);
    if (keyboardMoveTimeout) clearTimeout(keyboardMoveTimeout);
    keyboardMoveTimeout = setTimeout(() => {
      const t2 = getTokens().find((tk) => tk.id === id);
      if (t2) void handleMoveFinal({ tokenId: id, x: t2.positionX, y: t2.positionY });
    }, 500);
  }

  function flushKeyboardMove() {
    if (!keyboardMoveTimeout) return;
    clearTimeout(keyboardMoveTimeout);
    keyboardMoveTimeout = null;
    const id = tokenStore.selected.tokenId;
    const t = getTokens().find((tk) => tk.id === id);
    if (t) void handleMoveFinal({ tokenId: t.id, x: t.positionX, y: t.positionY });
  }

  function openCharacterSheet(tokenId: string) {
    const token = getTokens().find((t) => t.id === tokenId);
    if (!token?.character) return;
    const character = token.character;
    if (!getIsMJ() && character.owner?.id !== getCurrentUserId()) return;
    $q.dialog({ component: CharacterSheetDialog, componentProps: {
      character,
      isMJ: getIsMJ(),
      currentUserId: getCurrentUserId(),
      campaignCharacters: characterStore.getCharacters,
      gameSystemKey: campaignStore.currentCampaign?.gameSystemKey ?? null,
    } });
  }

  return {
    isOwnerOf,
    hitTestToken,
    startTokenDrag,
    handleSelect,
    handleDelete,
    onDrop,
    moveSelectedTokenBy,
    flushKeyboardMove,
    openCharacterSheet,
  };
}
