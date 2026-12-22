import { useEffect, useRef, useState } from 'react';
import type { NativeLiveMetrics } from '../types/os';
import { fetchLiveAndroidMetrics } from '../utils/androidBridge';
import { gatherHardwareReport, type HardwareReport } from '../utils/hardwareInfo';

type MetricKey = 'cpu' | 'memory' | 'gpu' | 'storage' | 'network';

interface SampleState {
  cpu: number[];
  memory: number[];
  gpu: number[];
  storage: number[];
  network: number[];
  fps: number;
  frameMs: number;
  ramLabel: string;
  ramPct: number;
  ramSub: string;
  storagePct: number;
  storageLabel: string;
  nativeMetrics: NativeLiveMetrics | null;
}

const HISTORY_LEN = 32;

function Sparkline({
  data,
  color,
  height = 36,
  showGrid = false,
}: {
  data: number[];
  color: string;
  height?: number;
  showGrid?: boolean;
}) {
  const maxIdx = Math.max(1, data.length - 1);
  const points = data.map((v, i) => {
    const x = (i / maxIdx) * 100;
    const y = 100 - Math.max(2, Math.min(98, v));
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const line = points.join(' ');
  const area = `0,100 ${line} 100,100`;

  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      style={{ height }}
      className="w-full overflow-hidden rounded border border-slate-300/60 bg-slate-950/[0.03] dark:border-white/10 dark:bg-black/30"
    >
      {showGrid && (
        <g stroke="currentColor" className="text-slate-400/20" strokeWidth="0.6">
          {[25, 50, 75].map((y) => (
            <line key={`h-${y}`} x1="0" y1={y} x2="100" y2={y} />
          ))}
          {[20, 40, 60, 80].map((x) => (
            <line key={`v-${x}`} x1={x} y1="0" x2={x} y2="100" />
          ))}
        </g>
      )}
      <polygon points={area} fill={color} fillOpacity="0.18" />
      <polyline
        points={line}
        fill="none"
        stroke={color}
        strokeWidth={showGrid ? '1.6' : '2.2'}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

interface PerformanceGraphsProps {
  shellRamMb?: number;
  compact?: boolean;
}

export function PerformanceGraphs({ shellRamMb = 180, compact = false }: PerformanceGraphsProps) {
  const [selected, setSelected] = useState<MetricKey>('gpu');
  const [hw, setHw] = useState<HardwareReport | null>(null);
  const [sample, setSample] = useState<SampleState>({
    cpu: Array(HISTORY_LEN).fill(12),
    memory: Array(HISTORY_LEN).fill(45),
    gpu: Array(HISTORY_LEN).fill(20),
    storage: Array(HISTORY_LEN).fill(24),
    network: Array(HISTORY_LEN).fill(10),
    fps: 60,
    frameMs: 16.6,
    ramLabel: 'Sampling...',
    ramPct: 45,
    ramSub: 'Checking runtime memory',
    storagePct: 24,
    storageLabel: 'Checking...',
    nativeMetrics: null,
  });

  const frameTimesRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);

  useEffect(() => {
    gatherHardwareReport().then(setHw).catch(() => {});
  }, []);

  // Measure real render FPS & frame duration via requestAnimationFrame
  useEffect(() => {
    lastFrameRef.current = performance.now();
    const tick = (now: number) => {
      const dt = now - lastFrameRef.current;
      lastFrameRef.current = now;
      if (dt > 0 && dt < 250) {
        const arr = frameTimesRef.current;
        arr.push(dt);
        if (arr.length > 60) arr.shift();
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };
    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Poll real live metrics every 1s (Android native exact RAM/storage when on APK)
  useEffect(() => {
    let active = true;
    const sampleOnce = async () => {
      const times = frameTimesRef.current;
      const avgMs =
        times.length > 0 ? times.reduce((a, b) => a + b, 0) / times.length : 16.6;
      const fps = Math.max(1, Math.min(120, Math.round(1000 / avgMs)));
      // GPU / compositor frame-budget pressure relative to 60Hz (16.67ms)
      const gpuPct = Math.max(4, Math.min(100, Math.round((avgMs / 33.3) * 100)));

      // Event-loop jitter CPU activity estimate (real browser timing delta, not random)
      const t0 = performance.now();
      let busy = 0;
      for (let i = 0; i < 4000; i++) busy += i & 1;
      const driftMs = performance.now() - t0 + (busy < 0 ? 0 : 0);
      const jitterPct = Math.max(
        5,
        Math.min(95, Math.round(8 + driftMs * 18 + Math.max(0, avgMs - 16.6) * 2.1))
      );

      // Native exact Android metrics (APK) or browser APIs
      const nativeMetrics = await fetchLiveAndroidMetrics();

      let ramPct = 48;
      let ramLabel = '';
      let ramSub = '';
      let storagePct = 18;
      let storageLabel = 'Checking...';

      if (nativeMetrics) {
        ramPct = nativeMetrics.ramPercent;
        ramLabel = `${(nativeMetrics.usedRamMb / 1024).toFixed(2)} / ${(nativeMetrics.totalRamMb / 1024).toFixed(2)} GB`;
        ramSub = `${nativeMetrics.availRamMb} MB available (Exact Android RAM)`;
        storagePct = Math.round((nativeMetrics.storageUsedGb / Math.max(0.1, nativeMetrics.storageTotalGb)) * 100);
        storageLabel = `${nativeMetrics.storageUsedGb.toFixed(1)} / ${nativeMetrics.storageTotalGb.toFixed(1)} GB`;
      } else {
        const perfMem = (performance as unknown as {
          memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number };
        }).memory;
        if (perfMem && perfMem.jsHeapSizeLimit > 0) {
          ramPct = Math.max(4, Math.min(98, Math.round((perfMem.usedJSHeapSize / perfMem.jsHeapSizeLimit) * 100)));
          ramLabel = `${(perfMem.usedJSHeapSize / (1024 * 1024)).toFixed(0)} MB heap`;
          ramSub = `Browser JS heap (${(perfMem.jsHeapSizeLimit / (1024 * 1024)).toFixed(0)} MB cap) · NEXUS ~${shellRamMb} MB`;
        } else {
          ramPct = Math.max(10, Math.min(95, Math.round(((1320 + shellRamMb) / 3072) * 100)));
          ramLabel = `~${((1320 + shellRamMb) / 1024).toFixed(2)} / 3.00 GB`;
          ramSub = `SM-T225 3GB estimate (open NEXUS windows: ~${shellRamMb} MB)`;
        }

        const navStorage = (navigator as unknown as {
          storage?: { estimate?: () => Promise<{ usage?: number; quota?: number }> };
        }).storage;
        if (navStorage?.estimate) {
          try {
            const est = await navStorage.estimate();
            if (est.quota) {
              storagePct = Math.max(1, Math.min(100, Math.round(((est.usage ?? 0) / est.quota) * 100)));
              storageLabel = `${((est.usage ?? 0) / (1024 * 1024)).toFixed(1)} MB / ${(est.quota / (1024 * 1024 * 1024)).toFixed(1)} GB`;
            }
          } catch {
            // ignore
          }
        }
      }

      const conn = (navigator as unknown as {
        connection?: { downlink?: number; rtt?: number; effectiveType?: string };
      }).connection;
      const netPct = !navigator.onLine
        ? 0
        : conn?.downlink
        ? Math.max(6, Math.min(100, Math.round((conn.downlink / 50) * 100)))
        : 20;

      if (!active) return;
      setSample((prev) => ({
        cpu: [...prev.cpu.slice(1), jitterPct],
        memory: [...prev.memory.slice(1), ramPct],
        gpu: [...prev.gpu.slice(1), gpuPct],
        storage: [...prev.storage.slice(1), storagePct],
        network: [...prev.network.slice(1), netPct],
        fps,
        frameMs: Number(avgMs.toFixed(1)),
        ramLabel,
        ramPct,
        ramSub,
        storagePct,
        storageLabel,
        nativeMetrics,
      }));
    };

    sampleOnce();
    const id = window.setInterval(sampleOnce, 1000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, [shellRamMb]);

  const cpuNow = sample.cpu[sample.cpu.length - 1];
  const gpuNow = sample.gpu[sample.gpu.length - 1];
  const netNow = sample.network[sample.network.length - 1];

  const cards: Array<{
    key: MetricKey;
    label: string;
    stat: string;
    sub: string;
    color: string;
    data: number[];
  }> = [
    {
      key: 'cpu',
      label: 'CPU',
      stat: `${cpuNow}%`,
      sub: hw?.cpuCores ?? 'Cores...',
      color: '#0ea5e9',
      data: sample.cpu,
    },
    {
      key: 'memory',
      label: 'Memory',
      stat: `${sample.ramPct}%`,
      sub: sample.ramLabel,
      color: '#8b5cf6',
      data: sample.memory,
    },
    {
      key: 'gpu',
      label: 'GPU',
      stat: `${sample.fps} FPS`,
      sub: `${sample.frameMs} ms · ${gpuNow}% frame budget`,
      color: '#10b981',
      data: sample.gpu,
    },
    {
      key: 'storage',
      label: 'Storage',
      stat: `${sample.storagePct}%`,
      sub: sample.storageLabel,
      color: '#f59e0b',
      data: sample.storage,
    },
    {
      key: 'network',
      label: 'Network',
      stat: navigator.onLine ? hw?.networkType ?? 'Online' : 'Offline',
      sub: hw?.networkDownlink ?? 'Active',
      color: '#06b6d4',
      data: sample.network,
    },
  ];

  const activeCard = cards.find((c) => c.key === selected) ?? cards[2];

  const detailStats: Array<[string, string]> = (() => {
    switch (selected) {
      case 'cpu':
        return [
          ['Activity estimate', `${cpuNow}% (event-loop)`],
          ['Logical cores', hw?.cpuCores ?? 'Detecting...'],
          ['Architecture', hw?.cpuArch ?? 'Detecting...'],
          ['Thermal status', sample.nativeMetrics?.thermalStatus ?? 'APK sensor only'],
          ['Target SoC', 'MediaTek Helio P22T'],
          ['Clock policy', 'Managed by Android OS'],
        ];
      case 'memory':
        return [
          ['In use', sample.ramLabel],
          ['Utilization', `${sample.ramPct}%`],
          ['Source', sample.nativeMetrics ? 'Exact Android ActivityManager' : 'Browser memory estimate'],
          ['NEXUS windows est.', `~${shellRamMb} MB`],
          ['Reported RAM', hw?.deviceMemoryGb ?? 'Restricted'],
          ['Target budget', '3 GB physical RAM'],
        ];
      case 'gpu':
        return [
          ['Live render rate', `${sample.fps} FPS`],
          ['Avg frame time', `${sample.frameMs} ms`],
          ['Frame budget load', `${gpuNow}%`],
          ['Graphics API', hw?.webglVersion ?? 'WebGL'],
          ['Max texture size', hw?.maxTextureSize ?? 'N/A'],
          ['Target GPU', 'PowerVR GE8320'],
        ];
      case 'storage':
        return [
          ['Usage', sample.storageLabel],
          ['Utilization', `${sample.storagePct}%`],
          ['Source', sample.nativeMetrics ? 'Exact Android StatFs' : 'Browser storage quota'],
          ['Target storage', '64 GB internal + microSD'],
        ];
      case 'network':
        return [
          ['Status', navigator.onLine ? 'Connected' : 'Offline'],
          ['Connection type', hw?.networkType ?? 'Standard'],
          ['Est. downlink', hw?.networkDownlink ?? 'Unavailable'],
          ['Latency (RTT)', hw?.networkRtt ?? 'Unavailable'],
          ['Activity index', `${netNow}%`],
        ];
    }
  })();

  return (
    <div className={`flex flex-col gap-3 ${compact ? '' : 'sm:flex-row'}`}>
      {/* Left Resource Selector Cards (Windows 11 Task Manager style) */}
      <div className={`grid shrink-0 grid-cols-2 gap-2 ${compact ? 'sm:grid-cols-5' : 'sm:w-52 sm:grid-cols-1'}`}>
        {cards.map((c) => {
          const isActive = c.key === selected;
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => setSelected(c.key)}
              className={`flex flex-col gap-1 rounded-xl border p-2.5 text-left transition-colors ${
                isActive
                  ? 'border-[var(--nexus-accent)] nexus-accent-soft-bg'
                  : 'border-slate-200 bg-slate-50/70 hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]'
              }`}
            >
              <div className="flex items-baseline justify-between gap-1">
                <span className="text-xs font-semibold">{c.label}</span>
                <span className="font-mono text-[11px] font-medium tabular-nums" style={{ color: c.color }}>
                  {c.stat}
                </span>
              </div>
              <Sparkline data={c.data} color={c.color} height={compact ? 24 : 28} />
              <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">{c.sub}</div>
            </button>
          );
        })}
      </div>

      {/* Right Main Graph Panel */}
      <div className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#141820]">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold">{activeCard.label}</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {selected === 'gpu'
                ? hw?.gpuRenderer ?? 'WebGL Renderer'
                : selected === 'cpu'
                ? `${hw?.cpuCores ?? 'CPU'} · ${hw?.cpuArch ?? ''}`
                : selected === 'memory'
                ? sample.ramSub
                : selected === 'storage'
                ? sample.storageLabel
                : navigator.onLine
                ? `Online · ${hw?.networkType ?? 'Standard'}`
                : 'Offline'}
            </p>
          </div>
          <span className="font-mono text-2xl font-semibold tabular-nums" style={{ color: activeCard.color }}>
            {activeCard.stat}
          </span>
        </div>

        <Sparkline data={activeCard.data} color={activeCard.color} height={150} showGrid />

        <div className="mt-2 flex justify-between text-[10px] text-slate-400">
          <span>32 seconds ago</span>
          <span>Live (1s refresh)</span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 border-t border-slate-200 pt-3 text-xs sm:grid-cols-3 dark:border-white/10">
          {detailStats.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <div className="text-[10px] text-slate-500 dark:text-slate-400">{label}</div>
              <div className="truncate font-mono text-[11px] font-medium tabular-nums">{value}</div>
            </div>
          ))}
        </div>

        {sample.nativeMetrics?.batteryTempC != null && (
          <div className="mt-3 rounded-lg bg-slate-100 px-3 py-1.5 text-[11px] text-slate-600 dark:bg-white/6 dark:text-slate-300">
            Live Battery Sensor: <strong>{sample.nativeMetrics.batteryTempC.toFixed(1)} °C</strong>
            {sample.nativeMetrics.batteryVoltageMv
              ? ` · ${sample.nativeMetrics.batteryVoltageMv} mV`
              : ''}{' '}
            · Thermal: <strong>{sample.nativeMetrics.thermalStatus}</strong>
          </div>
        )}

        <p className="mt-3 text-[10px] leading-relaxed text-slate-500 dark:text-slate-400">
          {sample.nativeMetrics
            ? 'RAM, Storage, Battery Temp, and Thermal Status are exact Android OS readings. Raw per-core CPU % and hardware GPU % are restricted by non-root Android security, so CPU/GPU graphs show live render timing and FPS.'
            : 'Web preview shows live measured FPS, frame time, WebGL GPU info, JS heap memory, and network stats. Installing the APK adds exact Android RAM, Storage, Battery Temp, and Thermal readings (non-root Android restricts raw CPU %/GPU %).'}
        </p>
      </div>
    </div>
  );
}
