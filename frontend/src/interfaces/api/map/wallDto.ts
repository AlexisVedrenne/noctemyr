export type WallType = 'solid' | 'invisible' | 'door' | 'window';
export type WallEditorMode = WallType | 'select';

export interface WallDto {
  id: string;
  mapStageId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  type: WallType;
  isDoorOpen: boolean;
  isDoorLocked: boolean;
  soundPreset?: string | null;
}
