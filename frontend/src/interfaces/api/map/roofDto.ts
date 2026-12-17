export interface RoofPoint {
  x: number;
  y: number;
}

/** A covered area of a level (drawn by the GM): the weather does not fall under it. */
export interface RoofDto {
  id: string;
  mapStageId: string;
  points: RoofPoint[];
}
