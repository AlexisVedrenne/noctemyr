import { shallowRef } from 'vue';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { VisionShape, LightShape } from 'src/composables/map/useVision';
import type { ExplorationCircle } from 'src/pixi/FogLayer';
import { ExplorationHistoryStore } from 'src/stores/explorationHistory';
import type { ExplorationHistoryDto } from 'src/interfaces/api/exploration/explorationHistoryDto';

type TokenPreviousPosition = { tokenId: string; cx: number; cy: number };

/** Same circle (2 px / 1 px grid): a token standing still adds nothing. */
const circleKey = (c: ExplorationCircle) =>
  `${Math.round(c.cx / 2)}:${Math.round(c.cy / 2)}:${Math.round(c.radius)}`;

export function useFogExploration() {
  const explorationHistoryStore = ExplorationHistoryStore();

  // Not deep-reactive on purpose: thousands of circles after a long session, read by the fog only.
  // `explorationHistory` = circles shown (selected character, or all); a new array = another view.
  const explorationHistory = shallowRef<ExplorationCircle[]>([]);
  const explorationByCharacter = shallowRef<Map<string, ExplorationCircle[]>>(new Map());
  const previousTokenPositions = new Map<string, TokenPreviousPosition>();
  // Keys of each character's circles (duplicate check without scanning the whole list).
  const keysByCharacter = new Map<string, Set<string>>();
  // Characters with circles not saved yet: the autosave sends only those.
  const dirtyCharacters = new Set<string>();

  function keysOf(characterId: string): Set<string> {
    let keys = keysByCharacter.get(characterId);
    if (!keys) {
      keys = new Set((explorationByCharacter.value.get(characterId) ?? []).map(circleKey));
      keysByCharacter.set(characterId, keys);
    }
    return keys;
  }

  function setCharacterCircles(characterId: string, circles: ExplorationCircle[]): void {
    explorationByCharacter.value.set(characterId, circles);
    keysByCharacter.delete(characterId);
  }

  function addCircleForCharacter(characterId: string, circle: ExplorationCircle): void {
    const keys = keysOf(characterId);
    const key = circleKey(circle);
    if (keys.has(key)) return;
    keys.add(key);

    let list = explorationByCharacter.value.get(characterId);
    if (!list) {
      list = [];
      explorationByCharacter.value.set(characterId, list);
    }
    list.push(circle);
    // The shown list is always a separate array (copy or union): add the circle there too.
    explorationHistory.value.push(circle);
    dirtyCharacters.add(characterId);
  }

  function accumulateExploration(visionShapes: VisionShape[], lightShapes: LightShape[]): void {
    for (const shape of visionShapes) {
      const characterId = shape.token.character?.id;
      if (!characterId) continue;

      const currentPos = { tokenId: shape.token.id, cx: shape.cx, cy: shape.cy };
      const prevPos = previousTokenPositions.get(shape.token.id);

      if (prevPos) {
        const dx = currentPos.cx - prevPos.cx;
        const dy = currentPos.cy - prevPos.cy;
        const distance = Math.sqrt(dx * dx + dy * dy);
        // A circle every quarter of the vision radius (at least 30 px): the union looks the same,
        // with far fewer circles to bake after a long session (every 30 px before: thousands).
        const stepDistance = Math.max(30, shape.radius / 4);
        const steps = Math.max(1, Math.ceil(distance / stepDistance));

        for (let step = 0; step <= steps; step++) {
          const t = steps > 0 ? step / steps : 0;
          const c: ExplorationCircle = {
            cx: prevPos.cx + dx * t,
            cy: prevPos.cy + dy * t,
            radius: shape.radius,
            startRad: shape.startRad,
            endRad: shape.endRad,
          };
          // Only store polygon for the exact current position; interpolated steps use arc fallback
          if (t === 1 && shape.polygon) c.polygon = shape.polygon;
          addCircleForCharacter(characterId, c);
        }
      } else {
        const c: ExplorationCircle = {
          cx: shape.cx,
          cy: shape.cy,
          radius: shape.radius,
          startRad: shape.startRad,
          endRad: shape.endRad,
        };
        if (shape.polygon) c.polygon = shape.polygon;
        addCircleForCharacter(characterId, c);
      }

      previousTokenPositions.set(shape.token.id, currentPos);
    }

    for (const shape of lightShapes) {
      const characterId = shape.token.character?.id;
      if (!characterId) continue;
      addCircleForCharacter(characterId, {
        cx: shape.cx,
        cy: shape.cy,
        radius: shape.radius,
        startRad: -Math.PI,
        endRad: Math.PI,
      });
    }
  }

  // canSave: exploration of every visible token is loaded for display, but only
  // characters the user controls may be written back (the server refuses the others).
  // Only characters with new circles are sent (the whole history of everyone was sent before).
  async function saveAllCharacterExplorations(
    mapStageId: string,
    canSave: (characterId: string) => boolean = () => true,
  ): Promise<void> {
    if (dirtyCharacters.size === 0) return;

    const now = new Date().toISOString();
    for (const characterId of [...dirtyCharacters]) {
      dirtyCharacters.delete(characterId);
      const circles = explorationByCharacter.value.get(characterId) ?? [];
      if (circles.length === 0 || !canSave(characterId)) continue;

      const payload: ExplorationHistoryDto = {
        characterId,
        mapStageId,
        explorationCircles: circles.map((c, i) => ({
          centerX: c.cx,
          centerY: c.cy,
          radius: c.radius,
          startRadians: c.startRad,
          endRadians: c.endRad,
          orderIndex: i,
          polygonPoints: c.polygon,
        })),
        updatedAt: now,
        createdAt: now,
      };

      await explorationHistoryStore.saveExploration(payload);
    }
  }

  function toCircles(dto: ExplorationHistoryDto | null | undefined): ExplorationCircle[] {
    if (!dto?.explorationCircles?.length) return [];
    return [...dto.explorationCircles]
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .map((c) => {
        const circle: ExplorationCircle = {
          cx: c.centerX,
          cy: c.centerY,
          radius: c.radius,
          startRad: c.startRadians,
          endRad: c.endRadians,
        };
        if (c.polygonPoints) circle.polygon = c.polygonPoints;
        return circle;
      });
  }

  function forgetAll(): void {
    explorationByCharacter.value = new Map();
    keysByCharacter.clear();
    dirtyCharacters.clear();
  }

  async function loadExplorationForAllTokens(
    tokens: TokenDto[],
    mapStageId: string,
    isMJ: boolean,
    currentUserId: string | null,
  ): Promise<void> {
    forgetAll();
    const shown: ExplorationCircle[] = [];

    const relevantTokens = isMJ
      ? tokens
      : tokens.filter((t) => t.character?.owner?.id === currentUserId);

    for (const token of relevantTokens) {
      const characterId = token.character?.id;
      if (!characterId) continue;

      const circles = toCircles(await explorationHistoryStore.fetchExploration(characterId, mapStageId));
      if (circles.length) {
        shown.push(...circles);
        setCharacterCircles(characterId, circles);
      }
    }
    explorationHistory.value = shown;
  }

  async function loadExplorationForSelectedToken(
    tokens: TokenDto[],
    mapStageId: string,
    isMJ: boolean,
    currentUserId: string | null,
    selectedTokenId: string | null,
  ): Promise<void> {
    if (!isMJ) {
      const ownedSelected = selectedTokenId
        ? tokens.find((t) => t.id === selectedTokenId && t.character?.owner?.id === currentUserId)
        : null;

      if (ownedSelected?.character?.id) {
        const circles = toCircles(
          await explorationHistoryStore.fetchExploration(ownedSelected.character.id, mapStageId),
        );
        forgetAll();
        if (circles.length) setCharacterCircles(ownedSelected.character.id, circles);
        explorationHistory.value = [...circles];
        return;
      }

      await loadExplorationForAllTokens(tokens, mapStageId, isMJ, currentUserId);
      return;
    }

    if (!selectedTokenId) {
      await loadExplorationForAllTokens(tokens, mapStageId, isMJ, currentUserId);
      return;
    }

    const selectedToken = tokens.find((t) => t.id === selectedTokenId);
    if (!selectedToken?.character?.id) {
      await loadExplorationForAllTokens(tokens, mapStageId, isMJ, currentUserId);
      return;
    }

    explorationHistory.value = toCircles(
      await explorationHistoryStore.fetchExploration(selectedToken.character.id, mapStageId),
    );
  }

  // Rebuild explorationHistory from in-memory explorationByCharacter — no API call.
  // Called on token selection change to avoid replacing live data with stale DB fetch.
  function rebuildExplorationFromMemory(
    selectedTokenId: string | null,
    tokens: TokenDto[],
    isMJ: boolean,
    currentUserId: string | null,
  ): void {
    const allCircles = (): ExplorationCircle[] => {
      const result: ExplorationCircle[] = [];
      for (const circles of explorationByCharacter.value.values()) result.push(...circles);
      return result;
    };

    if (isMJ) {
      if (!selectedTokenId) {
        explorationHistory.value = allCircles();
      } else {
        const characterId = tokens.find((t) => t.id === selectedTokenId)?.character?.id;
        explorationHistory.value = characterId && explorationByCharacter.value.has(characterId)
          ? [...(explorationByCharacter.value.get(characterId) ?? [])]
          : allCircles();
      }
    } else {
      const ownedSelected = selectedTokenId
        ? tokens.find((t) => t.id === selectedTokenId && t.character?.owner?.id === currentUserId)
        : null;
      const characterId = ownedSelected?.character?.id;
      explorationHistory.value = characterId && explorationByCharacter.value.has(characterId)
        ? [...(explorationByCharacter.value.get(characterId) ?? [])]
        : allCircles();
    }
  }

  function clearCharacterExploration(characterId: string): void {
    explorationByCharacter.value.delete(characterId);
    keysByCharacter.delete(characterId);
    dirtyCharacters.delete(characterId);
    const shown: ExplorationCircle[] = [];
    for (const circles of explorationByCharacter.value.values()) shown.push(...circles);
    explorationHistory.value = shown;
  }

  function resetExploration(): void {
    explorationHistory.value = [];
    forgetAll();
    previousTokenPositions.clear();
  }

  return {
    explorationHistory,
    explorationByCharacter,
    accumulateExploration,
    saveAllCharacterExplorations,
    loadExplorationForAllTokens,
    loadExplorationForSelectedToken,
    rebuildExplorationFromMemory,
    clearCharacterExploration,
    resetExploration,
  };
}
