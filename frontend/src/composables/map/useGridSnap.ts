export function useGridSnap(
  getGridSize: () => number,
  getMapWidth: () => number,
  getMapHeight: () => number,
  getSnapEnabled: () => boolean = () => true,
) {
  function snapToGrid(x: number, y: number) {
    if (!getSnapEnabled()) return { x, y };
    const g = getGridSize();
    const sx = Math.floor(x / g) * g;
    const sy = Math.floor(y / g) * g;
    return { x: sx, y: sy };
  }

  function clampToStage(x: number, y: number, widthCells = 1, heightCells = 1) {
    const g = getGridSize();
    const maxX = Math.max(0, getMapWidth() - g * widthCells);
    const maxY = Math.max(0, getMapHeight() - g * heightCells);
    return {
      x: Math.max(0, Math.min(maxX, x)),
      y: Math.max(0, Math.min(maxY, y)),
    };
  }

  return { snapToGrid, clampToStage };
}
