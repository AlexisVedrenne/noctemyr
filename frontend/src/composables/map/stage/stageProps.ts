import type { FogRenderConfig } from 'src/pixi/FogLayer';
import type { WallDto, WallEditorMode } from 'src/interfaces/api/map/wallDto';
import type { LightSourceDto } from 'src/interfaces/api/map/lightSourceDto';
import type { TokenDto } from 'src/interfaces/api/map/tokenDto';
import type { MapPinDto } from 'src/interfaces/api/map/mapPinDto';
import type { VisionShape, LightShape } from 'src/composables/map/useVision';

/** What the page gives to the map (`PixiStage`). */
export interface PixiStageProps {
  // Map / background
  mapUrl?: string;
  mapWidth?: number;
  mapHeight?: number;
  gridSize?: number;
  panX?: number;
  panY?: number;
  scale?: number;
  ambientColor?: string;
  ambientBrightness?: number;
  ambientSaturation?: number;
  // Tokens
  tokens?: TokenDto[];
  visibleTokenIds?: Set<string>;
  selectedTokenId?: string | null;
  isMJ?: boolean;
  currentUserId?: string | null;
  // Lights
  viewerTokens?: TokenDto[];
  fogEnabled?: boolean;
  // Pins
  pins?: MapPinDto[];
  isPreparation?: boolean;
  pinDragOverride?: { pinId: string; x: number; y: number } | null;
  hoveredPinId?: string | null;
  // Fog
  fogConfig?: FogRenderConfig;
  visionShapes?: VisionShape[];
  lightShapes?: LightShape[];
  mapStageId?: string;
  // Walls
  walls?: WallDto[];
  wallMode?: WallEditorMode | null;
  wallAnchor?: { x: number; y: number } | null;
  wallPreviewPos?: { x: number; y: number } | null;
  wallSnapTarget?: { x: number; y: number } | null;
  selectedWallId?: string | null;
  // DayNight
  dayNightEnabled?: boolean;
  timeOfDay?: number;
  staticLights?: LightSourceDto[];
  // Weather
  weatherType?: string;
  weatherIntensity?: number;
  weatherWindAngle?: number | null | undefined;
  /** Cloud shadows: 0 = none … 1 = heavy sky; speed 0 = still … 1 = fast. */
  cloudDensity?: number;
  cloudSpeed?: number;
  /** Covered areas (map pixels): no rain, snow, dust or leaves under them. */
  roofs?: { points: { x: number; y: number }[] }[];
  // Grid
  showGrid?: boolean;
  // Speaking
  speakingTokenIds?: Map<string, { color: string; level: number }>;
}

/** The same as the composables read them: a prop left out is undefined. */
export type StageProps = { readonly [K in keyof PixiStageProps]: PixiStageProps[K] | undefined };
