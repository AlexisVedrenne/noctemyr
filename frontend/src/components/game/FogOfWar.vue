<template>
  <div ref="rootDiv" class="fog-root" :style="{ width: width + 'px', height: height + 'px' }"></div>
</template>

<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch, nextTick, defineExpose } from 'vue';
import { realtime } from 'src/boot/realtime';
import type { BLEND_MODES } from 'pixi.js';
import { Application, Container, Graphics, Color } from 'pixi.js';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import { TokenStore } from 'src/stores/token';
import { ExplorationHistoryStore } from 'src/stores/explorationHistory';
import type { ExplorationHistoryDto } from 'src/interfaces/api/exploration/explorationHistoryDto';

export interface FogConfig {
  mapStageId: string;
  fogEnabled: boolean;
  fogExplorationEnabled: boolean;
  fogUnexploredOpacity: number;
  fogExploredOpacity: number;
  fogColorHex: string;
  fogResolution: number;
}

const props = defineProps<{
  width: number;
  height: number;
  gridSize: number;
  fogConfig: FogConfig;
  tokens: TokenDto[];
}>();

const app = ref<Application>();
const fogLayer = ref<Container>();
const rootDiv = ref<HTMLDivElement>();

// Containers séparés pour optimiser le rendu
const baseFogContainer = ref<Container>(); // Fog de base + historique (throttled)
const currentVisionContainer = ref<Container>(); // Vision actuelle (temps réel)

// Cache pour le rendu de l'historique
const exploredEraseCache = ref<Graphics>(); // Pour effacer le fog de base
const exploredMaskCache = ref<Graphics>(); // Masque des zones explorées
const lastHistoryLength = ref(0);
const tokenStore = TokenStore();
const explorationHistoryStore = ExplorationHistoryStore();
const ppm = 50;

// Type pour stocker l'historique des cercles de vision explorés
type ExplorationCircle = {
  cx: number;
  cy: number;
  radius: number;
  startRad: number;
  endRad: number;
};

// Historique mergé pour le rendu (tous personnages confondus)
const explorationHistory = ref<ExplorationCircle[]>([]);
// Historique par personnage pour la sauvegarde
const explorationByCharacter = ref<Map<string, ExplorationCircle[]>>(new Map());

// Tracker les positions précédentes des tokens pour interpoler le trajet
type TokenPreviousPosition = {
  tokenId: string;
  cx: number;
  cy: number;
};
const previousTokenPositions = ref<Map<string, TokenPreviousPosition>>(new Map());

// Timer auto-save debouncé
let autoSaveTimeout: ReturnType<typeof setTimeout> | null = null;

function metersToPixels(m: number) {
  return m * ppm;
}

type VisionShape = {
  cx: number;
  cy: number;
  radius: number;
  startRad: number;
  endRad: number;
  token: TokenDto;
};

function buildVisionShapes(): VisionShape[] {
  const shapes: VisionShape[] = [];
  const cell = props.gridSize || 100;
  const half = cell / 2;

  for (const t of props.tokens ?? []) {
    if (!t.character?.visionEnabled) continue;

    const range = metersToPixels(t.character.visionRangeMeters ?? 0);
    if (range <= 0) continue;

    const angleDeg = t.character.visionAngleDeg ?? 360;
    const angle = Math.max(0, Math.min(360, angleDeg));
    const halfAngleRad = (angle * Math.PI) / 360;

    shapes.push({
      cx: t.positionX + half,
      cy: t.positionY + half,
      radius: range,
      startRad: angle < 360 ? -halfAngleRad : -Math.PI,
      endRad: angle < 360 ? halfAngleRad : Math.PI,
      token: t,
    });
  }

  return shapes;
}

function drawVisionCircle(g: Graphics, cx: number, cy: number, r: number, a0: number, a1: number) {
  g.moveTo(cx, cy);
  g.arc(cx, cy, r, a0, a1);
  g.closePath();
}

function addCircleForCharacter(characterId: string, circle: ExplorationCircle) {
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

// Accumule l'exploration en interpolant le trajet du token
function accumulateExploration() {
  const shapes = buildVisionShapes();
  if (shapes.length === 0) return;

  const stepDistance = 30;

  for (const shape of shapes) {
    const token = shape.token;
    const characterId = token.character?.id;
    if (!characterId) continue;

    const currentPos = { tokenId: token.id, cx: shape.cx, cy: shape.cy };
    const prevPos = previousTokenPositions.value.get(token.id);

    if (prevPos) {
      const dx = currentPos.cx - prevPos.cx;
      const dy = currentPos.cy - prevPos.cy;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const steps = Math.max(1, Math.ceil(distance / stepDistance));

      for (let step = 0; step <= steps; step++) {
        const t = steps > 0 ? step / steps : 0;
        addCircleForCharacter(characterId, {
          cx: prevPos.cx + dx * t,
          cy: prevPos.cy + dy * t,
          radius: shape.radius,
          startRad: shape.startRad,
          endRad: shape.endRad,
        });
      }
    } else {
      addCircleForCharacter(characterId, {
        cx: shape.cx,
        cy: shape.cy,
        radius: shape.radius,
        startRad: shape.startRad,
        endRad: shape.endRad,
      });
    }

    previousTokenPositions.value.set(token.id, currentPos);
  }
}

// Construit le fog de base + historique (throttled)
function buildBaseFog() {
  if (!app.value || !baseFogContainer.value) return;

  const fogColor = new Color(props.fogConfig.fogColorHex).toNumber();

  // Nettoyer le container
  baseFogContainer.value.removeChildren();

  // ÉTAPE 1: Fog de base (zones non-explorées) - opacité maximale
  const baseFog = new Graphics();
  baseFog.rect(0, 0, props.width, props.height);
  baseFog.fill({
    color: fogColor,
    alpha: props.fogConfig.fogUnexploredOpacity,
  });
  baseFogContainer.value.addChild(baseFog);

  // ÉTAPE 2: Zones explorées - effacer le fog de base complètement
  if (props.fogConfig.fogExplorationEnabled && explorationHistory.value.length > 0) {
    const currentHistoryLength = explorationHistory.value.length;

    // Reconstruire les Graphics seulement si l'historique a changé
    if (lastHistoryLength.value !== currentHistoryLength) {
      // === Graphics pour effacer le fog de base ===
      exploredEraseCache.value = new Graphics();
      for (const circle of explorationHistory.value) {
        drawVisionCircle(
          exploredEraseCache.value,
          circle.cx,
          circle.cy,
          circle.radius,
          circle.startRad,
          circle.endRad,
        );
      }
      exploredEraseCache.value.fill({ color: 0xffffff });
      exploredEraseCache.value.blendMode = 'erase' as BLEND_MODES;

      // === Masque des zones explorées ===
      exploredMaskCache.value = new Graphics();
      for (const circle of explorationHistory.value) {
        drawVisionCircle(
          exploredMaskCache.value,
          circle.cx,
          circle.cy,
          circle.radius,
          circle.startRad,
          circle.endRad,
        );
      }
      exploredMaskCache.value.fill({ color: 0xffffff });

      lastHistoryLength.value = currentHistoryLength;
    }

    // Effacer les zones explorées
    if (exploredEraseCache.value) {
      baseFogContainer.value.addChild(exploredEraseCache.value);
    }

    // === Redessiner un fog uniforme semi-transparent sur les zones explorées ===
    if (exploredMaskCache.value) {
      // Créer un rectangle qui couvre toute la carte avec le fog semi-transparent
      const exploredOverlay = new Graphics();
      exploredOverlay.rect(0, 0, props.width, props.height);
      exploredOverlay.fill({ color: fogColor, alpha: props.fogConfig.fogExploredOpacity });

      // Appliquer le masque au fog overlay
      exploredOverlay.mask = exploredMaskCache.value;

      // Ajouter le masque d'abord (doit être dans le container pour fonctionner)
      baseFogContainer.value.addChild(exploredMaskCache.value);
      baseFogContainer.value.addChild(exploredOverlay);
    }
  }
}

// Met à jour la vision actuelle (temps réel, pas throttled)
function updateCurrentVision() {
  if (!currentVisionContainer.value) return;

  // Nettoyer la vision précédente
  currentVisionContainer.value.removeChildren();

  // ÉTAPE 3: Effacer complètement les zones de vision actuelle
  const currentShapes = buildVisionShapes();
  for (const shape of currentShapes) {
    const visionCircle = new Graphics();
    drawVisionCircle(visionCircle, shape.cx, shape.cy, shape.radius, shape.startRad, shape.endRad);
    visionCircle.fill({ color: 0xffffff });
    visionCircle.blendMode = 'erase' as BLEND_MODES;
    currentVisionContainer.value.addChild(visionCircle);
  }

  // Forcer le rendu
  if (app.value) {
    app.value.renderer.render({ container: app.value.stage });
  }
}

// Update complet (base + historique + vision)
function updateFog() {
  if (!app.value) return;

  if (!props.fogConfig.fogEnabled || !fogLayer.value) {
    if (fogLayer.value) fogLayer.value.visible = false;
    return;
  }

  fogLayer.value.visible = true;

  if (props.fogConfig.fogExplorationEnabled) {
    accumulateExploration();
  }

  buildBaseFog();
  updateCurrentVision();
}

async function saveAllCharacterExplorations() {
  if (explorationByCharacter.value.size === 0) return;

  const now = new Date().toISOString();
  for (const [characterId, circles] of explorationByCharacter.value.entries()) {
    if (circles.length === 0) continue;

    const payload: ExplorationHistoryDto = {
      characterId,
      mapStageId: props.fogConfig.mapStageId,
      explorationCircles: circles.map((c, i) => ({
        centerX: c.cx,
        centerY: c.cy,
        radius: c.radius,
        startRadians: c.startRad,
        endRadians: c.endRad,
        orderIndex: i,
        createdAt: now,
      })),
      updatedAt: now,
      createdAt: now,
    };

    await explorationHistoryStore.saveExploration(payload);
  }
}

async function saveExplorationManual() {
  await saveAllCharacterExplorations();
}

function scheduleAutoSave() {
  if (autoSaveTimeout) clearTimeout(autoSaveTimeout);
  autoSaveTimeout = setTimeout(() => {
    void saveAllCharacterExplorations();
    autoSaveTimeout = null;
  }, 2000);
}

async function loadExplorationForAllTokens() {
  explorationHistory.value = [];
  explorationByCharacter.value = new Map();
  lastHistoryLength.value = 0;

  for (const token of props.tokens) {
    const characterId = token.character?.id;
    if (!characterId) continue;

    const data = await explorationHistoryStore.fetchExploration(
      characterId,
      props.fogConfig.mapStageId,
    );

    if (data?.explorationCircles && data.explorationCircles.length > 0) {
      const sorted = [...data.explorationCircles].sort((a, b) => a.orderIndex - b.orderIndex);
      const circles = sorted.map((c) => ({
        cx: c.centerX,
        cy: c.centerY,
        radius: c.radius,
        startRad: c.startRadians,
        endRad: c.endRadians,
      }));
      explorationHistory.value.push(...circles);
      explorationByCharacter.value.set(characterId, circles);
    }
  }

  lastHistoryLength.value = 0;
  updateFog();
}

async function loadExplorationForSelectedToken() {
  const tokenId = tokenStore.selected.tokenId;
  if (!tokenId) {
    await loadExplorationForAllTokens();
    return;
  }

  const selectedToken = props.tokens.find((t) => t.id === tokenId);
  if (!selectedToken?.character?.id) {
    await loadExplorationForAllTokens();
    return;
  }

  const data = await explorationHistoryStore.fetchExploration(
    selectedToken.character.id,
    props.fogConfig.mapStageId,
  );

  if (data?.explorationCircles && data.explorationCircles.length > 0) {
    const sorted = [...data.explorationCircles].sort((a, b) => a.orderIndex - b.orderIndex);
    explorationHistory.value = sorted.map((c) => ({
      cx: c.centerX,
      cy: c.centerY,
      radius: c.radius,
      startRad: c.startRadians,
      endRad: c.endRadians,
    }));
  } else {
    explorationHistory.value = [];
  }

  lastHistoryLength.value = 0;
  updateFog();
}

function resetFog() {
  explorationHistory.value = [];
  previousTokenPositions.value.clear();

  // Nettoyer les caches
  if (exploredEraseCache.value) {
    exploredEraseCache.value.destroy();
    exploredEraseCache.value = undefined;
  }
  if (exploredMaskCache.value) {
    exploredMaskCache.value.destroy();
    exploredMaskCache.value = undefined;
  }

  lastHistoryLength.value = 0;
  updateFog();
  console.log('🔄 Fog reset');
}

function revealAll() {
  if (fogLayer.value) fogLayer.value.visible = false;
}

async function initPixi() {
  if (!rootDiv.value) return;

  const application = new Application();
  await application.init({
    width: props.width,
    height: props.height,
    backgroundAlpha: 0,
    antialias: true,
  });

  rootDiv.value.appendChild(application.canvas);
  app.value = application;

  fogLayer.value = new Container();
  application.stage.addChild(fogLayer.value);

  // Créer les deux containers séparés
  baseFogContainer.value = new Container();
  currentVisionContainer.value = new Container();

  fogLayer.value.addChild(baseFogContainer.value);
  fogLayer.value.addChild(currentVisionContainer.value);

  console.log('🎮 Fog of War initialized');
}

onMounted(async () => {
  await initPixi();
  await nextTick();
  // Si les tokens sont déjà là au montage, charger l'histo directement
  if (props.tokens.length > 0) {
    initialLoadDone.value = true;
    await loadExplorationForAllTokens();
  } else {
    updateFog();
  }

  realtime.setHandlers({
    onFogReset: (stageId: string) => {
      if (stageId === props.fogConfig.mapStageId) {
        resetFog();
      }
    },
  });
});

onBeforeUnmount(() => {
  if (autoSaveTimeout) clearTimeout(autoSaveTimeout);
  try {
    app.value?.destroy(true);
  } catch (e) {
    console.error('Error destroying app:', e);
  }
});

// Throttle pour l'historique seulement
let updateHistoryTimeout: ReturnType<typeof setTimeout> | null = null;
function throttledUpdateHistory(immediate = false) {
  if (immediate) {
    if (updateHistoryTimeout) clearTimeout(updateHistoryTimeout);
    if (props.fogConfig.fogExplorationEnabled) {
      accumulateExploration();
    }
    buildBaseFog();
    return;
  }

  if (updateHistoryTimeout) return; // Déjà en attente
  updateHistoryTimeout = setTimeout(() => {
    if (props.fogConfig.fogExplorationEnabled) {
      accumulateExploration();
      scheduleAutoSave();
    }
    buildBaseFog();
    updateHistoryTimeout = null;
  }, 100); // 100ms de délai
}

// Watch config changes avec comparaison de clé
const fogConfigKey = ref('');
watch(
  () => {
    // Créer une clé unique basée sur les valeurs de config
    return `${props.fogConfig.fogEnabled}|${props.fogConfig.fogExplorationEnabled}|${props.fogConfig.fogUnexploredOpacity}|${props.fogConfig.fogExploredOpacity}|${props.fogConfig.fogColorHex}`;
  },
  (newKey) => {
    if (newKey !== fogConfigKey.value) {
      console.log('⚙️ Fog config changed');
      fogConfigKey.value = newKey;
      updateFog(); // Immédiat pour les changements de config
    }
  },
);

// Watch token positions - vision actuelle en temps réel
watch(
  () => {
    // Créer une clé pour détecter les changements de position
    return props.tokens
      .filter((t) => t.character?.visionEnabled)
      .map((t) => `${t.id}:${t.positionX}:${t.positionY}`)
      .sort()
      .join('|');
  },
  () => {
    // Mettre à jour la vision actuelle immédiatement (pas de throttle)
    updateCurrentVision();
  },
);

// Watch pour l'historique (throttled)
const tokenHistoryKey = ref('');
watch(
  () => {
    // Arrondir les positions pour l'historique (moins sensible)
    return props.tokens
      .filter((t) => t.character?.visionEnabled)
      .map((t) => `${t.id}:${Math.round(t.positionX / 10)}:${Math.round(t.positionY / 10)}`)
      .sort()
      .join('|');
  },
  (newKey) => {
    if (newKey !== tokenHistoryKey.value) {
      console.log('🔄 Token history changed');
      tokenHistoryKey.value = newKey;
      throttledUpdateHistory(); // Throttled pour l'historique
    }
  },
);

// Chargement initial : quand les tokens arrivent pour la première fois sur la scène
const initialLoadDone = ref(false);
watch(
  () => props.tokens.length,
  async (newLen) => {
    if (newLen > 0 && !initialLoadDone.value) {
      initialLoadDone.value = true;
      await loadExplorationForAllTokens();
    }
  },
);

// Watch pour réinitialiser l'historique en mémoire au changement de token sélectionné
watch(
  () => tokenStore.selected.tokenId,
  async () => {
    await loadExplorationForSelectedToken();
  },
);

defineExpose({ updateFog, resetFog, revealAll, saveExplorationManual });
</script>

<style scoped>
.fog-root {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 60;
}
</style>
