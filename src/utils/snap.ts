import type { SnapZone, WindowRect } from '../types/os';

export const TASKBAR_HEIGHT = 48;

export function getSnapRect(
  zone: SnapZone,
  viewportWidth: number,
  viewportHeight: number,
  taskbarHeight: number = TASKBAR_HEIGHT
): WindowRect {
  const usableHeight = Math.max(240, viewportHeight - taskbarHeight);
  const halfW = Math.floor(viewportWidth / 2);
  const halfH = Math.floor(usableHeight / 2);

  switch (zone) {
    case 'left':
      return { x: 0, y: 0, width: halfW, height: usableHeight };
    case 'right':
      return { x: halfW, y: 0, width: viewportWidth - halfW, height: usableHeight };
    case 'top-left':
      return { x: 0, y: 0, width: halfW, height: halfH };
    case 'top-right':
      return { x: halfW, y: 0, width: viewportWidth - halfW, height: halfH };
    case 'bottom-left':
      return { x: 0, y: halfH, width: halfW, height: usableHeight - halfH };
    case 'bottom-right':
      return { x: halfW, y: halfH, width: viewportWidth - halfW, height: usableHeight - halfH };
    case 'maximize':
    default:
      return { x: 0, y: 0, width: viewportWidth, height: usableHeight };
  }
}

export function detectEdgeSnapZone(
  pointerX: number,
  pointerY: number,
  viewportWidth: number,
  viewportHeight: number,
  threshold: number = 22
): SnapZone | null {
  const usableHeight = Math.max(240, viewportHeight - TASKBAR_HEIGHT);
  const atLeft = pointerX <= threshold;
  const atRight = pointerX >= viewportWidth - threshold;
  const atTop = pointerY <= threshold;
  const atBottom = pointerY >= usableHeight - threshold;

  if (atLeft && atTop) return 'top-left';
  if (atRight && atTop) return 'top-right';
  if (atLeft && atBottom) return 'bottom-left';
  if (atRight && atBottom) return 'bottom-right';
  if (atTop) return 'maximize';
  if (atLeft) return 'left';
  if (atRight) return 'right';
  return null;
}

export function clampWindowRect(
  rect: WindowRect,
  minWidth: number,
  minHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  taskbarHeight: number = TASKBAR_HEIGHT
): WindowRect {
  const usableHeight = Math.max(220, viewportHeight - taskbarHeight);
  const maxW = Math.max(220, viewportWidth);
  const width = Math.min(Math.max(rect.width, Math.min(minWidth, maxW)), maxW);
  const height = Math.min(Math.max(rect.height, Math.min(minHeight, usableHeight)), usableHeight);
  const x = Math.min(Math.max(rect.x, -width + 120), viewportWidth - 80);
  const y = Math.min(Math.max(rect.y, 0), Math.max(0, usableHeight - 40));
  return { x, y, width, height };
}

export function computeInitialWindowRect(
  defaultWidth: number,
  defaultHeight: number,
  existingCount: number,
  viewportWidth: number,
  viewportHeight: number
): WindowRect {
  const usableHeight = Math.max(260, viewportHeight - TASKBAR_HEIGHT);
  const isCompact = viewportWidth < 768;

  if (isCompact) {
    return {
      x: 0,
      y: 0,
      width: viewportWidth,
      height: usableHeight,
    };
  }

  const width = Math.min(defaultWidth, Math.max(300, viewportWidth - 48));
  const height = Math.min(defaultHeight, Math.max(260, usableHeight - 36));
  const step = (existingCount % 7) * 26;
  const baseX = Math.max(16, Math.floor((viewportWidth - width) / 2) - 40 + step);
  const baseY = Math.max(14, Math.floor((usableHeight - height) / 2) - 24 + step);

  return clampWindowRect(
    { x: baseX, y: baseY, width, height },
    Math.min(300, width),
    Math.min(220, height),
    viewportWidth,
    viewportHeight
  );
}
