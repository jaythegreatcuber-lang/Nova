import { useEffect, useRef, useState } from 'react';
import { fetchLiveAndroidMetrics } from '../utils/androidBridge';

interface FpsOverlayProps {
  batteryLevel: number;
  gameMode: boolean;
}

export function FpsOverlay({ batteryLevel, gameMode }: FpsOverlayProps) {
  const [fps, setFps] = useState(60);
  const [frameMs, setFrameMs] = useState(16.6);
  const [ramText, setRamText] = useState<string | null>(null);
  const frameCountRef = useRef(0);
  const lastReportRef = useRef(0);

  useEffect(() => {
    lastReportRef.current = performance.now();
    let rafId = 0;
    const loop = (now: number) => {
      frameCountRef.current += 1;
      const elapsed = now - lastReportRef.current;
      if (elapsed >= 500) {
        const curFps = Math.round((frameCountRef.current * 1000) / elapsed);
        setFps(Math.max(1, Math.min(120, curFps)));
        setFrameMs(Number((elapsed / frameCountRef.current).toFixed(1)));
        frameCountRef.current = 0;
        lastReportRef.current = now;
      }
      rafId = window.requestAnimationFrame(loop);
    };
    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  useEffect(() => {
    let mounted = true;
    const updateRam = async () => {
      const native = await fetchLiveAndroidMetrics();
      if (!mounted) return;
      if (native) {
        setRamText(`${native.ramPercent}% RAM`);
      } else {
        const mem = (performance as unknown as {
          memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number };
        }).memory;
        if (mem?.jsHeapSizeLimit) {
          setRamText(`${Math.round(mem.usedJSHeapSize / (1024 * 1024))}MB heap`);
        } else {
          setRamText(null);
        }
      }
    };
    updateRam();
    const id = window.setInterval(updateRam, 2000);
    return () => {
      mounted = false;
      window.clearInterval(id);
    };
  }, []);

  return (
    <div
      aria-label="Gaming performance overlay"
      className="pointer-events-none fixed right-3 top-3 z-[9200] flex items-center gap-2.5 rounded-lg border border-white/15 bg-black/75 px-3 py-1.5 font-mono text-[11px] font-medium text-white shadow-lg backdrop-blur-md tabular-nums"
    >
      <span className={fps >= 50 ? 'text-emerald-400' : fps >= 30 ? 'text-amber-400' : 'text-rose-400'}>
        {fps} FPS
      </span>
      <span className="text-white/40">|</span>
      <span className="text-slate-200">{frameMs} ms</span>
      {ramText && (
        <>
          <span className="text-white/40">|</span>
          <span className="text-sky-300">{ramText}</span>
        </>
      )}
      <span className="text-white/40">|</span>
      <span className="text-slate-300">{batteryLevel}%</span>
      {gameMode && (
        <>
          <span className="text-white/40">|</span>
          <span className="text-violet-300">GAME</span>
        </>
      )}
    </div>
  );
}
