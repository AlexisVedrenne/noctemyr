import type { TokenDto } from './tokenDto';
import type { WallDto } from './wallDto';
import type { LightSourceDto } from './lightSourceDto';

export interface StageSnapshotPayload {
  tokens: TokenDto[];
  walls: WallDto[];
  lights: LightSourceDto[];
}
