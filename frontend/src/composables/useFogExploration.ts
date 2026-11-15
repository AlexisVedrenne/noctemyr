import { ref } from 'vue';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { VisionShape, LightShape } from 'src/composables/useVision';
import type { ExplorationCircle } from 'src/pixi/FogLayer';
import { ExplorationHistoryStore } from 'src/stores/explorationHistory';
import type { ExplorationHistoryDto } from 'src/interfaces/api/exploration/explorationHistoryDto';

type TokenPreviousPosition = { tokenId: string; cx: number; cy: number };

export function useFogExploration() {
  const explorationHistoryStore = ExplorationHistoryStore();

  const explorationHistory = ref<ExplorationCircle[]>([]);
  const explorationByCharacter = ref<Map<string, ExplorationCircle[]>>(new Map());
  const previousTokenPositions = ref<Map<string, TokenPreviousPosition>>(new Map());

  function addCircleForCharacter(characterId: string, circle: ExplorationCircle): void {
    const exists = explorationHistory.value.some(
      (h) =>
        Math.abs(h.cx - circle.cx) < 2 &&
        Math.abs(h.cy - circle.cy) < 2 &&
        Math.abs(h.radius - circle.radius) < 1,
    );
    if (exists) return;

    explorationHistory.value.push(circle);

    if (!explorationByCharacter.value.has(characterId)) {
      explorationByCharacter.value.set(characterId, []);
    }
    explorationByCharacter.value.get(characterId)!.push(circle);
  }

  function accumulateExploration(visionShapes: VisionShape[], lightShapes: LightShape[]): void {
    const stepDistance = 30;

    for (const shape of visionShapes) {
      const characterId = shape.token.character?.id;
      if (!characterId) continue;

      const currentPos = { tokenId: shape.token.id, cx: shape.cx, cy: shape.cy };
      const prevPos = previousTokenPositions.value.get(shape.token.id);

      if (prevPos) {
        const dx = currentPos.cx - prevPos.cx;
        const dy = currentPos.cy - prevPos.cy;
        const distance = Math.sqrt(dx * dx + dy * dy);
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

      previousTokenPositions.value.set(shape.token.id, currentPos);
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
  async function saveAllCharacterExplorations(
    mapStageId: string,
    canSave: (characterId: string) => boolean = () => true,
  ): Promise<void> {
    if (explorationByCharacter.value.size === 0) return;

    const now = new Date().toISOString();
    for (const [characterId, circles] of explorationByCharacter.value.entries()) {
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
          createdAt: now,
          polygonPoints: c.polygon,
        })),
        updatedAt: now,
        createdAt: now,
      };

      await explorationHistoryStore.saveExploration(payload);
    }
  }

  async function loadExplorationForAllTokens(
    tokens: TokenDto[],
    mapStageId: string,
    isMJ: boolean,
    currentUserId: string | null,
  ): Promise<void> {
    explorationHistory.value = [];
    explorationByCharacter.value = new Map();

    const relevantTokens = isMJ
      ? tokens
      : tokens.filter((t) => t.character?.owner?.id === currentUserId);

    for (const token of relevantTokens) {
      const characterId = token.character?.id;
      if (!characterId) continue;

      const data = await explorationHistoryStore.fetchExploration(characterId, mapStageId);

      if (data?.explorationCircles?.length) {
        const sorted = [...data.explorationCircles].sort((a, b) => a.orderIndex - b.orderIndex);
        const circles: ExplorationCircle[] = sorted.map((c) => {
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
        explorationHistory.value.push(...circles);
        explorationByCharacter.value.set(characterId, circles);
      }
    }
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
        const data = await explorationHistoryStore.fetchExploration(
          ownedSelected.character.id,
          mapStageId,
        );
        explorationHistory.value = [];
        explorationByCharacter.value = new Map();
        if (data?.explorationCircles?.length) {
          const sorted = [...data.explorationCircles].sort((a, b) => a.orderIndex - b.orderIndex);
          const circles = sorted.map((c) => ({
            cx: c.centerX,
            cy: c.centerY,
            radius: c.radius,
            startRad: c.startRadians,
            endRad: c.endRadians,
          }));
          explorationHistory.value = circles;
          explorationByCharacter.value.set(ownedSelected.character.id, circles);
        }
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

    const data = await explorationHistoryStore.fetchExploration(
      selectedToken.character.id,
      mapStageId,
    );
    explorationHistory.value = data?.explorationCircles?.length
      ? [...data.explorationCircles]
          .sort((a, b) => a.orderIndex - b.orderIndex)
          .map((c): ExplorationCircle => {
            const circle: ExplorationCircle = {
              cx: c.centerX,
              cy: c.centerY,
              radius: c.radius,
              startRad: c.startRadians,
              endRad: c.endRadians,
            };
            if (c.polygonPoints) circle.polygon = c.polygonPoints;
            return circle;
          })
      : [];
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
    explorationHistory.value = [];
    for (const circles of explorationByCharacter.value.values()) {
      explorationHistory.value.push(...circles);
    }
  }

  function resetExploration(): void {
    explorationHistory.value = [];
    explorationByCharacter.value = new Map();
    previousTokenPositions.value.clear();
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
