import type { WindowState } from '../types/os';
import { AppIcon } from './AppIcon';

interface AltTabSwitcherProps {
  windows: WindowState[];
  selectedIndex: number;
}

export function AltTabSwitcher({ windows, selectedIndex }: AltTabSwitcherProps) {
  if (windows.length === 0) return null;

  return (
    <div className="fixed inset-0 z-[9500] flex items-center justify-center bg-black/35 backdrop-blur-sm">
      <div className="nexus-glass-strong flex max-w-[90vw] flex-wrap items-center justify-center gap-3 rounded-2xl border border-slate-300/60 p-5 shadow-2xl dark:border-white/15">
        {windows.map((w, idx) => {
          const active = idx === selectedIndex;
          return (
            <div
              key={w.instanceId}
              className={`flex w-28 flex-col items-center gap-2 rounded-xl border p-3 text-center transition-colors ${
                active
                  ? 'nexus-accent-soft-bg border-[var(--nexus-accent)]'
                  : 'border-transparent'
              }`}
            >
              <AppIcon appId={w.appId} size={38} />
              <span className="w-full truncate text-xs font-medium text-slate-900 dark:text-slate-100">
                {w.title}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
