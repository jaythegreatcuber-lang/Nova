import { Plus, X } from 'lucide-react';
import { APPS } from '../constants/apps';
import type { VirtualDesktop, WindowState } from '../types/os';
import { AppIcon } from './AppIcon';

interface TaskViewProps {
  desktops: VirtualDesktop[];
  activeDesktopId: string;
  windows: WindowState[];
  wallpaperUrl: string;
  onSelectDesktop: (id: string) => void;
  onAddDesktop: () => void;
  onRemoveDesktop: (id: string) => void;
  onFocusWindow: (instanceId: string) => void;
  onCloseWindow: (instanceId: string) => void;
  onMoveWindowToDesktop: (instanceId: string, desktopId: string) => void;
  onClose: () => void;
}

export function TaskView({
  desktops,
  activeDesktopId,
  windows,
  wallpaperUrl,
  onSelectDesktop,
  onAddDesktop,
  onRemoveDesktop,
  onFocusWindow,
  onCloseWindow,
  onMoveWindowToDesktop,
  onClose,
}: TaskViewProps) {
  const activeWindows = windows.filter((w) => w.desktopId === activeDesktopId);

  return (
    <div
      role="dialog"
      aria-label="Task View"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 bottom-12 z-[8400] flex flex-col justify-between bg-slate-950/65 p-6 backdrop-blur-xl"
    >
      {/* Open windows on active desktop */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-white">
            Open windows · {desktops.find((d) => d.id === activeDesktopId)?.name}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
          >
            Done
          </button>
        </div>

        {activeWindows.length === 0 ? (
          <div className="flex h-52 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-sm text-slate-300">
            No open windows on this desktop.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {activeWindows.map((win) => {
              const def = APPS[win.appId];
              return (
                <div
                  key={win.instanceId}
                  className="group flex flex-col overflow-hidden rounded-xl border border-white/15 bg-slate-900/90 shadow-xl transition-transform hover:-translate-y-0.5"
                >
                  <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <AppIcon appId={win.appId} size={18} />
                      <span className="truncate text-xs font-medium text-white">
                        {win.title}
                      </span>
                    </div>
                    <button
                      type="button"
                      aria-label={`Close ${win.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onCloseWindow(win.instanceId);
                      }}
                      className="rounded p-1 text-slate-400 hover:bg-rose-600 hover:text-white"
                    >
                      <X size={13} />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onFocusWindow(win.instanceId);
                      onClose();
                    }}
                    className="flex h-36 flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-800 to-slate-900 p-4 text-center"
                  >
                    <AppIcon appId={win.appId} size={42} />
                    <span className="text-xs text-slate-300">{def.category}</span>
                    {win.isMinimized && (
                      <span className="text-[11px] text-slate-400">Minimized</span>
                    )}
                  </button>

                  {desktops.length > 1 && (
                    <div className="flex items-center gap-1.5 border-t border-white/10 px-3 py-2 text-[11px] text-slate-300">
                      <span>Move to:</span>
                      {desktops
                        .filter((d) => d.id !== activeDesktopId)
                        .map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => onMoveWindowToDesktop(win.instanceId, d.id)}
                            className="rounded bg-white/10 px-2 py-0.5 hover:bg-[var(--nexus-accent)] hover:text-white"
                          >
                            {d.name}
                          </button>
                        ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Virtual Desktops Bar */}
      <div className="mt-6 flex items-center gap-3 overflow-x-auto pb-1">
        {desktops.map((d) => {
          const isActive = d.id === activeDesktopId;
          const count = windows.filter((w) => w.desktopId === d.id).length;
          return (
            <div key={d.id} className="group relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  onSelectDesktop(d.id);
                  onClose();
                }}
                className={`flex flex-col items-start gap-1.5 rounded-xl border p-1.5 transition-colors ${
                  isActive
                    ? 'border-[var(--nexus-accent)] bg-white/15'
                    : 'border-white/15 bg-white/5 hover:bg-white/10'
                }`}
              >
                <div className="relative h-20 w-36 overflow-hidden rounded-lg">
                  <img
                    src={wallpaperUrl}
                    alt={d.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-black/25 p-1.5 flex items-end justify-end">
                    <span className="rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white tabular-nums">
                      {count} win
                    </span>
                  </div>
                </div>
                <span className="px-1 text-xs font-medium text-white">{d.name}</span>
              </button>

              {desktops.length > 1 && (
                <button
                  type="button"
                  aria-label={`Remove ${d.name}`}
                  onClick={() => onRemoveDesktop(d.id)}
                  className="absolute -right-1.5 -top-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-white shadow-md hover:bg-rose-600"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          );
        })}

        <button
          type="button"
          onClick={onAddDesktop}
          className="flex h-[110px] w-36 shrink-0 flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/30 bg-white/5 text-xs font-medium text-white transition-colors hover:bg-white/15"
        >
          <Plus size={20} />
          New desktop
        </button>
      </div>
    </div>
  );
}
