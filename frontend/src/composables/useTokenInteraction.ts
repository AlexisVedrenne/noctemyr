import { reactive } from 'vue';
import type { Ref } from 'vue';
import { MapStore } from 'src/stores/map';
import { TokenStore } from 'src/stores/token';
import { CharacterStore } from 'src/stores/character';
import { ExplorationHistoryStore } from 'src/stores/explorationHistory';
import { CampaignStore } from 'src/stores/campaign';
import { useCampaignPermissions } from 'src/composables/useCampaignPermissions';
import dialog from 'src/plugin/dialog';
import CharacterSheetDialog from 'src/components/game/CharacterSheetDialog.vue';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { WallDto } from 'src/interfaces/api/map/wallDto';
import { tokenMovementBlocked, clampMovementToWall, wallsInteriorIntersectAABB } from 'src/pixi/wallCollision';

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
) {
  const map = MapStore();
  const tokenStore = TokenStore();
  const characterStore = CharacterStore();
  const explorationHistoryStore = ExplorationHistoryStore();
  const campaignStore = CampaignStore();

  const { canMoveTokens } = useCampaignPermissions();
  const tokenDrag = reactive({ active: false, tokenId: '', dx: 0, dy: 0 });
  let keyboardMoveTimeout: ReturnType<typeof setTimeout> | null = null;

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
    if (!getIsMJ() && !canMoveTokens()) return;
    if (!isOwnerOf(t)) return;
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
      // Player: tick-based movement — 1 cell per 150 ms toward cursor target.
      // Gives same constant speed as keyboard, and wall collision checked per step
      // (prevents bypassing walls by jumping large distances in one drag event).
      let targetX = ghostX;
      let targetY = ghostY;

      const onMove = (me: MouseEvent) => {
        if (!tokenDrag.active) return;
        didDrag = true;
        const wp = screenToWorld(me.clientX, me.clientY);
        const { x, y } = snapToGrid(wp.x - tokenDrag.dx, wp.y - tokenDrag.dy);
        const clamped = clampToStage(x, y, wCells, hCells);
        targetX = clamped.x;
        targetY = clamped.y;
      };

      const tick = () => {
        if (!tokenDrag.active) return;
        const g = getGridSize();
        const dx = targetX - ghostX;
        const dy = targetY - ghostY;
        if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return; // already at target cell

        // Advance one grid cell toward target along the larger axis (cardinal movement).
        const stepX = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? g : -g) : 0;
        const stepY = Math.abs(dy) > Math.abs(dx) ? (dy > 0 ? g : -g) : 0;
        const nextX = ghostX + stepX;
        const nextY = ghostY + stepY;
        const walls = getWalls();
        const moved = clampMovementToWall(
          ghostX, ghostY, nextX, nextY, wCells, hCells, g, walls,
        );
        if (!wallsInteriorIntersectAABB(moved.x, moved.y, wCells, hCells, g, walls)) {
          ghostX = moved.x;
          ghostY = moved.y;
          handleMove({ tokenId: t.id, x: ghostX, y: ghostY });
          pixiStageRef.value?.showTokenGhost(ghostX, ghostY, wCells, hCells, getGridSize());
        }
      };

      const intervalId = setInterval(tick, 150);

      const cleanup = () => {
        tokenDrag.active = false;
        tokenDrag.tokenId = '';
        clearInterval(intervalId);
        pixiStageRef.value?.hideTokenHover();
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
        window.removeEventListener('keydown', onEscape);
      };
      const onUp = () => {
        if (!tokenDrag.active) return;
        setSuppressNextClick(didDrag);
        if (didDrag) void handleMoveFinal({ tokenId: t.id, x: ghostX, y: ghostY });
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

  async function handleDelete(tokenId: string) {
    if (!map.currentStage?.id) return;
    const token = getTokens().find((t) => t.id === tokenId);
    const characterId = token?.character?.id;
    await tokenStore.deleteToken(map.currentStage.id, tokenId);
    if (characterId) {
      pixiStageRef.value?.clearCharacterExploration(characterId);
      await explorationHistoryStore.deleteExploration(characterId, map.currentStage.id);
    }
  }

  async function handleMoveFinal(payload: { tokenId: string; x: number; y: number }) {
    if (!map.currentStage?.id) return;
    tokenStore.updateTokenPosition(map.currentStage.id, payload.tokenId, payload.x, payload.y);
    await tokenStore.updateTokenNow(map.currentStage.id, payload.tokenId);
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
    if (!getIsMJ() && !canMoveTokens()) return;
    const id = tokenStore.selected.tokenId;
    if (!id) return;
    const t = getTokens().find((tk) => tk.id === id);
    if (!t || !isOwnerOf(t)) return;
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
      // Collision base: snapped on the movement axis (so path-based wall detection works from
      // the grid reference frame). Sub-grid offset preserved on the perpendicular axis (sliding).
      baseX = (dxCells !== 0 || isOnGridX) ? snapped.x : t.positionX;
      baseY = (dyCells !== 0 || isOnGridY) ? snapped.y : t.positionY;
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
    // Also block if the destination cell itself contains a wall (catches inter-cell walls
    // not detected by the path check when base==target).
    const destHasWall = wallsInteriorIntersectAABB(target.x, target.y, wCells, hCells, g, getWalls());
    if (tokenMovementBlocked(baseX, baseY, target.x, target.y, wCells, hCells, g, getWalls()) || destHasWall) {
      // Slide flush against the wall when starting from a grid-aligned position.
      // isOnGrid guard prevents re-sliding when token is already at a sub-grid wall position.
      if (isOnGrid) {
        const slideTo = clampMovementToWall(baseX, baseY, target.x, target.y, wCells, hCells, g, getWalls());
        const movedEnough = Math.abs(slideTo.x - baseX) > 2 || Math.abs(slideTo.y - baseY) > 2;
        const noWallInside = !wallsInteriorIntersectAABB(slideTo.x, slideTo.y, wCells, hCells, g, getWalls());
        if (movedEnough && noWallInside) {
          handleMove({ tokenId: t.id, x: slideTo.x, y: slideTo.y });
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
    dialog.showDialogComponent(CharacterSheetDialog, () => {}, {
      character,
      isMJ: getIsMJ(),
      currentUserId: getCurrentUserId(),
      campaignCharacters: characterStore.getCharacters,
      gameSystemKey: campaignStore.currentCampaign?.gameSystemKey ?? null,
    });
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
