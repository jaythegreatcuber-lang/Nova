import { useState } from 'react';
import { Minimize2, Sparkles, XCircle } from 'lucide-react';
import { APPS } from '../../constants/apps';
import type { WindowState } from '../../types/os';
import { PerformanceGraphs } from '../PerformanceGraphs';

interface TaskManagerAppProps {
  windows: WindowState[];
  performanceMode: boolean;
  onFocusWindow: (instanceId: string) => void;
  onMinimizeWindow: (instanceId: string) => void;
  onCloseWindow: (instanceId: string) => void;
  onRecoverMemory: () => void;
  onTogglePerformance: (val: boolean) => void;
}

export function TaskManagerApp({
  windows,
  performanceMode,
  onFocusWindow,
  onMinimizeWindow,
  onCloseWindow,
  onRecoverMemory,
  onTogglePerformance,
}: TaskManagerAppProps) {
  const [tab, setTab] = useState<'processes' | 'performance' | 'startup'>('performance');
  const shellRamMb = windows.reduce((sum, w) => sum + APPS[w.appId].estimatedRamMb, 145);

  return (
    <div className="flex h-full flex-col bg-white text-slate-900 dark:bg-[#191d24] dark:text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-white/10 dark:bg-[#141820]">
        <div className="flex gap-1">
          {(['processes', 'performance', 'startup'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-md px-3 py-1.5 font-medium capitalize ${
                tab === t ? 'nexus-accent-bg text-white' : 'hover:bg-slate-200/70 dark:hover:bg-white/10'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onTogglePerformance(!performanceMode)}
            className={`rounded-md border px-2.5 py-1 text-[11px] font-medium ${
              performanceMode
                ? 'border-[var(--nexus-accent)] nexus-accent-soft-bg nexus-accent-text'
                : 'border-slate-300 dark:border-white/15'
            }`}
          >
            {performanceMode ? 'RAM Saver: On' : 'RAM Saver: Off'}
          </button>
          <button
            type="button"
            onClick={onRecoverMemory}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1 font-medium hover:bg-slate-100 dark:border-white/15 dark:hover:bg-white/10"
          >
            <Sparkles size={13} /> Recover memory
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {tab === 'processes' && (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] text-slate-500 dark:border-white/10">
                <th className="py-2">Window / Process</th>
                <th className="py-2">State</th>
                <th className="py-2 text-right">Est. RAM</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-white/6">
              {windows.map((w) => (
                <tr key={w.instanceId} className="hover:bg-slate-50 dark:hover:bg-white/5">
                  <td className="py-2.5 font-medium">{w.title}</td>
                  <td className="py-2.5 text-slate-500">
                    {w.isMinimized ? 'Minimized' : w.isMaximized ? 'Maximized' : 'Active'}
                  </td>
                  <td className="py-2.5 text-right font-mono tabular-nums">
                    {APPS[w.appId].estimatedRamMb} MB
                  </td>
                  <td className="py-2.5 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onFocusWindow(w.instanceId)}
                        className="rounded px-2 py-1 text-[11px] hover:bg-slate-200 dark:hover:bg-white/10"
                      >
                        Focus
                      </button>
                      <button
                        type="button"
                        aria-label={`Minimize ${w.title}`}
                        onClick={() => onMinimizeWindow(w.instanceId)}
                        className="rounded p-1 hover:bg-slate-200 dark:hover:bg-white/10"
                      >
                        <Minimize2 size={13} />
                      </button>
                      <button
                        type="button"
                        aria-label={`End task ${w.title}`}
                        onClick={() => onCloseWindow(w.instanceId)}
                        className="rounded p-1 text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                      >
                        <XCircle size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {windows.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-500">
                    No active windows running.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}

        {tab === 'performance' && <PerformanceGraphs shellRamMb={shellRamMb} />}

        {tab === 'startup' && (
          <div className="divide-y divide-slate-200 text-xs dark:divide-white/8">
            {[
              { name: 'NEXUS Desktop Shell', impact: 'Low', status: 'Enabled' },
              { name: 'Window Manager & Snap Engine', impact: 'Low', status: 'Enabled' },
              { name: 'Android Notification Bridge', impact: 'Low', status: 'On APK only' },
              { name: 'Low-Memory Recovery Listener', impact: 'Minimal', status: 'Enabled' },
            ].map((s) => (
              <div key={s.name} className="flex items-center justify-between py-3">
                <div>
                  <div className="font-medium">{s.name}</div>
                  <div className="text-[11px] text-slate-500">Impact: {s.impact}</div>
                </div>
                <span className="text-slate-500">{s.status}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
