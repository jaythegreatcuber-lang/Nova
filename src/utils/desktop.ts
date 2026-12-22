import type { DesktopItem, IconSpacing } from '../types/os';

export interface DesktopGridMetrics {
  cellW: number;
  cellH: number;
  maxCols: number;
  maxRows: number;
}

export function getDesktopGridMetrics(
  viewportW: number,
  viewportH: number,
  iconSpacing: IconSpacing = 'comfortable',
  taskbarHeight = 48
): DesktopGridMetrics {
  const cellW = iconSpacing === 'compact' ? 84 : iconSpacing === 'spacious' ? 112 : 96;
  const cellH = iconSpacing === 'compact' ? 88 : iconSpacing === 'spacious' ? 114 : 100;
  const usableW = Math.max(cellW, viewportW - 24);
  const usableH = Math.max(cellH, viewportH - taskbarHeight - 24);
  return {
    cellW,
    cellH,
    maxCols: Math.max(1, Math.floor(usableW / cellW)),
    maxRows: Math.max(1, Math.floor(usableH / cellH)),
  };
}

/**
 * Find the first unoccupied (col, row) inside the visible desktop grid.
 * Fills column-by-column top-to-bottom so new folders never appear above
 * the viewport or hidden behind the taskbar.
 */
export function findFreeDesktopSlot(
  items: DesktopItem[],
  maxCols: number,
  maxRows: number
): { col: number; row: number } {
  const safeCols = Math.max(1, maxCols);
  const safeRows = Math.max(1, maxRows);
  const occupied = new Set(
    items.map((it) => `${Math.max(0, Math.min(safeCols - 1, Math.floor(it.col)))}:${Math.max(0, Math.min(safeRows - 1, Math.floor(it.row)))}`)
  );

  for (let col = 0; col < safeCols; col++) {
    for (let row = 0; row < safeRows; row++) {
      if (!occupied.has(`${col}:${row}`)) {
        return { col, row };
      }
    }
  }

  // Grid is completely saturated: place in last visible slot rather than off-screen.
  return { col: safeCols - 1, row: safeRows - 1 };
}

/**
 * Clamp all desktop icons into visible grid bounds and resolve collisions.
 */
export function clampDesktopItems(
  items: DesktopItem[],
  maxCols: number,
  maxRows: number
): DesktopItem[] {
  const safeCols = Math.max(1, maxCols);
  const safeRows = Math.max(1, maxRows);
  const used = new Set<string>();
  const placed: DesktopItem[] = [];

  for (const item of items) {
    let col = Number.isFinite(item.col) ? Math.floor(item.col) : 0;
    let row = Number.isFinite(item.row) ? Math.floor(item.row) : 0;
    col = Math.max(0, Math.min(safeCols - 1, col));
    row = Math.max(0, Math.min(safeRows - 1, row));

    if (used.has(`${col}:${row}`)) {
      const slot = findFreeDesktopSlot(placed, safeCols, safeRows);
      col = slot.col;
      row = slot.row;
    }

    used.add(`${col}:${row}`);
    placed.push({ ...item, col, row });
  }

  return placed;
}

/**
 * Migrate legacy labels saved in localStorage (e.g. Browser -> Chrome).
 */
export function normalizeDesktopItems(items: DesktopItem[]): DesktopItem[] {
  return items.map((item) => {
    if (item.appId === 'browser' && item.label === 'Browser') {
      return { ...item, label: 'Chrome' };
    }
    return item;
  });
}
