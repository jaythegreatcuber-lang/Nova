import React, { useEffect, useRef, useState } from 'react';
import { Copy, Minus, Square, X } from 'lucide-react';
import { APPS } from '../constants/apps';
import type { SnapZone, WindowRect, WindowState } from '../types/os';
import { clampWindowRect, detectEdgeSnapZone, TASKBAR_HEIGHT } from '../utils/snap';
import { AppIcon } from './AppIcon';

interface WindowFrameProps {
  win: WindowState;
  isFocused: boolean;
  onFocus: () => void;
  onClose: () => void;
  onMinimize: () => void;
  onToggleMaximize: () => void;
  onSnap: (zone: SnapZone) => void;
  onUpdateRect: (rect: WindowRect, clearSnap?: boolean) => void;
  onDragSnapPreview: (zone: SnapZone | null) => void;
  children: React.ReactNode;
}

type ResizeDir = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

export function WindowFrame({
  win,
  isFocused,
  onFocus,
  onClose,
  onMinimize,
  onToggleMaximize,
  onSnap,
  onUpdateRect,
  onDragSnapPreview,
  children,
}: WindowFrameProps) {
  const def = APPS[win.appId];
  const [showSnapMenu, setShowSnapMenu] = useState(false);
  const snapTimerRef = useRef<number | null>(null);
  const dragState = useRef<{
    type: 'move' | 'resize';
    dir?: ResizeDir;
    startX: number;
    startY: number;
    startRect: WindowRect;
    wasMaximized: boolean;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (snapTimerRef.current) window.clearTimeout(snapTimerRef.current);
    };
  }, []);

  const handleTitlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    onFocus();

    const startRect: WindowRect = {
      x: win.x,
      y: win.y,
      width: win.width,
      height: win.height,
    };

    dragState.current = {
      type: 'move',
      startX: e.clientX,
      startY: e.clientY,
      startRect,
      wasMaximized: win.isMaximized,
    };

    const onMove = (ev: PointerEvent) => {
      const ds = dragState.current;
      if (!ds) return;
      const dx = ev.clientX - ds.startX;
      const dy = ev.clientY - ds.startY;
      if (Math.hypot(dx, dy) < 4) return;

      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const baseW = ds.wasMaximized && win.prevRect ? win.prevRect.width : ds.startRect.width;
      const baseH = ds.wasMaximized && win.prevRect ? win.prevRect.height : ds.startRect.height;
      const baseX = ds.wasMaximized ? ev.clientX - baseW / 2 : ds.startRect.x + dx;
      const baseY = ds.wasMaximized ? Math.max(0, ev.clientY - 18) : ds.startRect.y + dy;

      const next = clampWindowRect(
        { x: baseX, y: baseY, width: baseW, height: baseH },
        def.minWidth,
        def.minHeight,
        vw,
        vh,
        TASKBAR_HEIGHT
      );
      onUpdateRect(next, true);
      onDragSnapPreview(detectEdgeSnapZone(ev.clientX, ev.clientY, vw, vh));
    };

    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      const zone = detectEdgeSnapZone(ev.clientX, ev.clientY, window.innerWidth, window.innerHeight);
      if (zone && dragState.current && Math.hypot(ev.clientX - dragState.current.startX, ev.clientY - dragState.current.startY) >= 8) {
        onSnap(zone);
      }
      onDragSnapPreview(null);
      dragState.current = null;
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleResizePointerDown = (dir: ResizeDir) => (e: React.PointerEvent) => {
    if (e.button !== 0 || win.isMaximized) return;
    e.preventDefault();
    e.stopPropagation();
    onFocus();

    const startRect: WindowRect = { x: win.x, y: win.y, width: win.width, height: win.height };
    dragState.current = {
      type: 'resize',
      dir,
      startX: e.clientX,
      startY: e.clientY,
      startRect,
      wasMaximized: false,
    };

    const onMove = (ev: PointerEvent) => {
      const ds = dragState.current;
      if (!ds) return;
      const dx = ev.clientX - ds.startX;
      const dy = ev.clientY - ds.startY;
      let { x, y, width, height } = ds.startRect;
      const minW = Math.min(def.minWidth, window.innerWidth - 20);
      const minH = Math.min(def.minHeight, window.innerHeight - TASKBAR_HEIGHT - 20);

      if (dir.includes('e')) width = Math.max(minW, ds.startRect.width + dx);
      if (dir.includes('s')) height = Math.max(minH, ds.startRect.height + dy);
      if (dir.includes('w')) {
        const candidateW = Math.max(minW, ds.startRect.width - dx);
        x = ds.startRect.x + (ds.startRect.width - candidateW);
        width = candidateW;
      }
      if (dir.includes('n')) {
        const candidateH = Math.max(minH, ds.startRect.height - dy);
        y = Math.max(0, ds.startRect.y + (ds.startRect.height - candidateH));
        height = candidateH;
      }

      onUpdateRect(
        clampWindowRect({ x, y, width, height }, minW, minH, window.innerWidth, window.innerHeight, TASKBAR_HEIGHT),
        true
      );
    };

    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      dragState.current = null;
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  if (win.isMinimized) return null;

  const isEdgeFull = win.isMaximized;

  return (
    <section
      role="dialog"
      aria-label={win.title}
      data-testid={`window-${win.appId}`}
      data-focused={isFocused ? 'true' : 'false'}
      onPointerDown={onFocus}
      style={{
        left: `${win.x}px`,
        top: `${win.y}px`,
        width: `${win.width}px`,
        height: `${win.height}px`,
        zIndex: win.zIndex,
      }}
      className={`animate-nexus-win fixed flex flex-col overflow-hidden bg-white text-slate-900 dark:bg-[#191d24] dark:text-slate-100 ${
        isEdgeFull ? 'rounded-none' : 'rounded-xl'
      } ${isFocused ? 'nexus-window-shadow-focused' : 'nexus-window-shadow opacity-[0.985]'}`}
    >
      {/* Title Bar */}
      <div
        onPointerDown={handleTitlePointerDown}
        onDoubleClick={onToggleMaximize}
        className="flex h-10 shrink-0 cursor-default touch-none items-center justify-between border-b border-slate-200/80 bg-slate-100/90 pl-3 pr-0 select-none dark:border-white/8 dark:bg-[#141820]/95"
      >
        <div className="flex min-w-0 items-center gap-2">
          <AppIcon appId={win.appId} size={18} />
          <span className="truncate text-[13px] font-medium tracking-[0.01em] text-slate-800 dark:text-slate-100">
            {win.title}
          </span>
        </div>

        <div className="relative flex h-full shrink-0 items-center">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onMinimize();
            }}
            aria-label={`Minimize ${win.title}`}
            className="inline-flex h-full w-11 items-center justify-center text-slate-600 transition-colors hover:bg-slate-200/80 dark:text-slate-300 dark:hover:bg-white/10"
          >
            <Minus size={14} />
          </button>

          <div
            className="relative h-full"
            onMouseEnter={() => {
              if (snapTimerRef.current) window.clearTimeout(snapTimerRef.current);
              snapTimerRef.current = window.setTimeout(() => setShowSnapMenu(true), 240);
            }}
            onMouseLeave={() => {
              if (snapTimerRef.current) window.clearTimeout(snapTimerRef.current);
              snapTimerRef.current = window.setTimeout(() => setShowSnapMenu(false), 160);
            }}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowSnapMenu(false);
                onToggleMaximize();
              }}
              aria-label={win.isMaximized ? `Restore ${win.title}` : `Maximize ${win.title}`}
              className="inline-flex h-full w-11 items-center justify-center text-slate-600 transition-colors hover:bg-slate-200/80 dark:text-slate-300 dark:hover:bg-white/10"
            >
              {win.isMaximized ? <Copy size={12} /> : <Square size={12} />}
            </button>

            {showSnapMenu && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="nexus-glass-strong animate-nexus-panel absolute right-0 top-full z-50 mt-1 w-60 rounded-xl border border-slate-200 p-2.5 shadow-2xl dark:border-white/12"
              >
                <div className="mb-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Snap Layouts
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {/* Split 50/50 */}
                  <div className="grid h-12 grid-cols-2 gap-1 rounded-md bg-slate-200/60 p-1 dark:bg-white/8">
                    <button
                      type="button"
                      aria-label="Snap Left Half"
                      onClick={() => {
                        onSnap('left');
                        setShowSnapMenu(false);
                      }}
                      className="rounded-sm bg-slate-400/50 transition-colors hover:bg-[var(--nexus-accent)] dark:bg-white/25"
                    />
                    <button
                      type="button"
                      aria-label="Snap Right Half"
                      onClick={() => {
                        onSnap('right');
                        setShowSnapMenu(false);
                      }}
                      className="rounded-sm bg-slate-400/50 transition-colors hover:bg-[var(--nexus-accent)] dark:bg-white/25"
                    />
                  </div>
                  {/* 4 Quarters */}
                  <div className="grid h-12 grid-cols-2 grid-rows-2 gap-1 rounded-md bg-slate-200/60 p-1 dark:bg-white/8">
                    <button
                      type="button"
                      aria-label="Snap Top Left"
                      onClick={() => {
                        onSnap('top-left');
                        setShowSnapMenu(false);
                      }}
                      className="rounded-sm bg-slate-400/50 transition-colors hover:bg-[var(--nexus-accent)] dark:bg-white/25"
                    />
                    <button
                      type="button"
                      aria-label="Snap Top Right"
                      onClick={() => {
                        onSnap('top-right');
                        setShowSnapMenu(false);
                      }}
                      className="rounded-sm bg-slate-400/50 transition-colors hover:bg-[var(--nexus-accent)] dark:bg-white/25"
                    />
                    <button
                      type="button"
                      aria-label="Snap Bottom Left"
                      onClick={() => {
                        onSnap('bottom-left');
                        setShowSnapMenu(false);
                      }}
                      className="rounded-sm bg-slate-400/50 transition-colors hover:bg-[var(--nexus-accent)] dark:bg-white/25"
                    />
                    <button
                      type="button"
                      aria-label="Snap Bottom Right"
                      onClick={() => {
                        onSnap('bottom-right');
                        setShowSnapMenu(false);
                      }}
                      className="rounded-sm bg-slate-400/50 transition-colors hover:bg-[var(--nexus-accent)] dark:bg-white/25"
                    />
                  </div>
                  {/* Maximize */}
                  <div className="grid h-12 grid-cols-1 rounded-md bg-slate-200/60 p-1 dark:bg-white/8">
                    <button
                      type="button"
                      aria-label="Maximize Window"
                      onClick={() => {
                        onSnap('maximize');
                        setShowSnapMenu(false);
                      }}
                      className="rounded-sm bg-slate-400/50 transition-colors hover:bg-[var(--nexus-accent)] dark:bg-white/25"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            aria-label={`Close ${win.title}`}
            className="inline-flex h-full w-11 items-center justify-center text-slate-600 transition-colors hover:bg-rose-600 hover:text-white dark:text-slate-300 dark:hover:bg-rose-600 dark:hover:text-white"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* App Content */}
      <div className="relative min-h-0 flex-1 overflow-hidden">{children}</div>

      {/* 8-Direction Resize Handles (disabled when maximized) */}
      {!win.isMaximized && (
        <>
          <div onPointerDown={handleResizePointerDown('n')} className="absolute left-2 right-2 top-0 h-1.5 cursor-ns-resize" />
          <div onPointerDown={handleResizePointerDown('s')} className="absolute bottom-0 left-2 right-2 h-1.5 cursor-ns-resize" />
          <div onPointerDown={handleResizePointerDown('w')} className="absolute bottom-2 left-0 top-2 w-1.5 cursor-ew-resize" />
          <div onPointerDown={handleResizePointerDown('e')} className="absolute bottom-2 right-0 top-2 w-1.5 cursor-ew-resize" />
          <div onPointerDown={handleResizePointerDown('nw')} className="absolute left-0 top-0 h-3 w-3 cursor-nwse-resize" />
          <div onPointerDown={handleResizePointerDown('ne')} className="absolute right-0 top-0 h-3 w-3 cursor-nesw-resize" />
          <div onPointerDown={handleResizePointerDown('sw')} className="absolute bottom-0 left-0 h-3 w-3 cursor-nesw-resize" />
          <div onPointerDown={handleResizePointerDown('se')} className="absolute bottom-0 right-0 h-3.5 w-3.5 cursor-nwse-resize" />
        </>
      )}
    </section>
  );
}
