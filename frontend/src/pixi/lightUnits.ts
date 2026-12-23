/**
 * Units of the ranges stored by the server (the fields say "meters" for historical reasons).
 *
 * - Characters (vision, carried light, attenuation): in cells, so they follow the grid of the map.
 * - Lights placed on a level: in units of 50 px, whatever the grid. LightSourceDialog converts
 *   them to and from cells.
 */
export const PLACED_LIGHT_UNIT_PX = 50;

/** Range of a character in map pixels. */
export function cellsToPx(cells: number | null | undefined, gridSize: number): number {
  return (cells ?? 0) * gridSize;
}
