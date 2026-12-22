import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Lock,
  Pin,
  PinOff,
  Power,
  RotateCcw,
  Search,
  Smartphone,
} from 'lucide-react';
import { APP_LIST, APPS } from '../constants/apps';
import type { AppId, FileNode, OSSettings } from '../types/os';
import { AppIcon } from './AppIcon';

interface StartMenuProps {
  settings: OSSettings;
  recentFiles: FileNode[];
  onClose: () => void;
  onOpenApp: (appId: AppId, param?: string) => void;
  onTogglePinTaskbar: (appId: AppId) => void;
  onAddDesktopShortcut: (appId: AppId) => void;
  onLock: () => void;
  onRestartShell: () => void;
  onOpenAndroidPowerInfo: () => void;
  onOpenSearch: (initialQuery: string) => void;
}

export function StartMenu({
  settings,
  recentFiles,
  onClose,
  onOpenApp,
  onTogglePinTaskbar,
  onAddDesktopShortcut,
  onLock,
  onRestartShell,
  onOpenAndroidPowerInfo,
  onOpenSearch,
}: StartMenuProps) {
  const [view, setView] = useState<'pinned' | 'all'>('pinned');
  const [query, setQuery] = useState('');
  const [powerOpen, setPowerOpen] = useState(false);

  const visibleApps = useMemo(
    () => APP_LIST.filter((a) => !settings.hiddenAppIds.includes(a.id)),
    [settings.hiddenAppIds]
  );

  const pinnedApps = useMemo(
    () =>
      settings.pinnedStartApps
        .filter((id) => !settings.hiddenAppIds.includes(id))
        .map((id) => APPS[id]),
    [settings.pinnedStartApps, settings.hiddenAppIds]
  );

  const sortedAllApps = useMemo(
    () => [...visibleApps].sort((a, b) => a.title.localeCompare(b.title)),
    [visibleApps]
  );

  const filteredApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return view === 'pinned' ? pinnedApps : sortedAllApps;
    return visibleApps.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.keywords.some((k) => k.includes(q))
    );
  }, [query, view, pinnedApps, sortedAllApps, visibleApps]);

  const handleLaunch = (id: AppId, param?: string) => {
    onOpenApp(id, param);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[8500]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="Start menu"
        className={`nexus-glass-strong animate-nexus-panel fixed bottom-14 flex max-h-[calc(100vh-76px)] w-[min(600px,calc(100vw-24px))] flex-col overflow-hidden rounded-xl border border-slate-300/70 shadow-2xl dark:border-white/12 ${
          settings.taskbarAlign === 'center'
            ? 'left-1/2 -translate-x-1/2'
            : 'left-3'
        }`}
      >
        {/* Top Search */}
        <div className="p-5 pb-3">
          <div className="flex items-center gap-2.5 rounded-full border border-slate-300/80 bg-white/90 px-4 py-2 dark:border-white/12 dark:bg-black/30">
            <Search size={16} className="text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && query.trim()) {
                  if (filteredApps.length > 0) {
                    handleLaunch(filteredApps[0].id);
                  } else {
                    onClose();
                    onOpenSearch(query);
                  }
                }
              }}
              placeholder="Search apps, settings, and files"
              aria-label="Search in Start menu"
              className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
            />
          </div>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-4">
          {query.trim() ? (
            <div>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Matching apps ({filteredApps.length})
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSearch(query);
                  }}
                  className="text-xs font-medium nexus-accent-text hover:underline"
                >
                  Search everything
                </button>
              </div>
              {filteredApps.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  No matching built-in apps. Try searching files and settings.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {filteredApps.map((app) => (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => handleLaunch(app.id)}
                      className="flex items-center gap-3 rounded-lg p-2.5 text-left transition-colors hover:bg-black/6 dark:hover:bg-white/10"
                    >
                      <AppIcon appId={app.id} size={32} />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium text-slate-900 dark:text-slate-100">
                          {app.title}
                        </div>
                        <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {app.category}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : view === 'pinned' ? (
            <>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Pinned
                </h2>
                <button
                  type="button"
                  onClick={() => setView('all')}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300/70 bg-white/70 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:bg-white dark:border-white/10 dark:bg-white/8 dark:text-slate-200 dark:hover:bg-white/15"
                >
                  All apps <ChevronRight size={13} />
                </button>
              </div>

              <div className="grid grid-cols-4 gap-1 sm:grid-cols-6">
                {pinnedApps.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => handleLaunch(app.id)}
                    className="group flex flex-col items-center gap-1.5 rounded-lg px-2 py-3 transition-colors hover:bg-black/6 dark:hover:bg-white/10"
                  >
                    <AppIcon appId={app.id} size={34} />
                    <span className="max-w-full truncate text-[11px] font-medium text-slate-800 dark:text-slate-100">
                      {app.shortTitle}
                    </span>
                  </button>
                ))}
              </div>

              <div className="mt-5 mb-2.5 flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Recommended
                </h2>
                <button
                  type="button"
                  onClick={() => handleLaunch('explorer')}
                  className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100"
                >
                  Open File Explorer
                </button>
              </div>

              <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {recentFiles.slice(0, 4).map((file) => (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() =>
                      file.mimeType.startsWith('image/')
                        ? handleLaunch('photos', file.id)
                        : handleLaunch('notepad', file.id)
                    }
                    className="flex items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-black/6 dark:hover:bg-white/10"
                  >
                    <AppIcon
                      appId={file.mimeType.startsWith('image/') ? 'photos' : 'notepad'}
                      size={28}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-slate-900 dark:text-slate-100">
                        {file.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {new Date(file.updatedAt).toLocaleDateString([], {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  All applications ({sortedAllApps.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setView('pinned')}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300/70 bg-white/70 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:bg-white dark:border-white/10 dark:bg-white/8 dark:text-slate-200 dark:hover:bg-white/15"
                >
                  <ChevronLeft size={13} /> Back
                </button>
              </div>
              <div className="space-y-0.5">
                {sortedAllApps.map((app) => {
                  const isPinned = settings.pinnedTaskbarApps.includes(app.id);
                  return (
                    <div
                      key={app.id}
                      className="flex items-center justify-between rounded-lg px-2 py-1.5 transition-colors hover:bg-black/6 dark:hover:bg-white/10"
                    >
                      <button
                        type="button"
                        onClick={() => handleLaunch(app.id)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <AppIcon appId={app.id} size={28} />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium text-slate-900 dark:text-slate-100">
                            {app.title}
                          </div>
                          <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {app.category}
                          </div>
                        </div>
                      </button>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onTogglePinTaskbar(app.id)}
                          title={isPinned ? 'Unpin from taskbar' : 'Pin to taskbar'}
                          aria-label={isPinned ? `Unpin ${app.title} from taskbar` : `Pin ${app.title} to taskbar`}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-black/10 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                        >
                          {isPinned ? <PinOff size={14} /> : <Pin size={14} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => onAddDesktopShortcut(app.id)}
                          title="Add desktop shortcut"
                          aria-label={`Add ${app.title} to desktop`}
                          className="rounded-md px-2 py-1 text-[11px] text-slate-600 hover:bg-black/10 dark:text-slate-300 dark:hover:bg-white/10"
                        >
                          Shortcut
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer: Profile + Power */}
        <div className="relative flex h-14 shrink-0 items-center justify-between border-t border-slate-300/60 bg-black/[0.03] px-5 dark:border-white/10 dark:bg-black/25">
          <button
            type="button"
            onClick={() => handleLaunch('settings', 'accounts')}
            className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-black/6 dark:hover:bg-white/10"
          >
            <img
              src={settings.profile.avatarUrl}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="h-8 w-8 rounded-full object-cover"
            />
            <span className="text-xs font-medium text-slate-900 dark:text-slate-100">
              {settings.profile.name}
            </span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setPowerOpen((v) => !v)}
              aria-label="Power options"
              aria-expanded={powerOpen}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-700 transition-colors hover:bg-black/8 dark:text-slate-200 dark:hover:bg-white/10"
            >
              <Power size={17} />
            </button>

            {powerOpen && (
              <div className="nexus-glass-strong animate-nexus-panel absolute bottom-11 right-0 z-50 w-52 rounded-xl border border-slate-300/70 p-1.5 shadow-2xl dark:border-white/15">
                <button
                  type="button"
                  onClick={() => {
                    setPowerOpen(false);
                    onClose();
                    onLock();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-slate-800 hover:bg-black/6 dark:text-slate-100 dark:hover:bg-white/10"
                >
                  <Lock size={14} /> Lock screen
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPowerOpen(false);
                    onClose();
                    onRestartShell();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-slate-800 hover:bg-black/6 dark:text-slate-100 dark:hover:bg-white/10"
                >
                  <RotateCcw size={14} /> Restart NEXUS Shell
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPowerOpen(false);
                    onClose();
                    onOpenAndroidPowerInfo();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs text-slate-800 hover:bg-black/6 dark:text-slate-100 dark:hover:bg-white/10"
                >
                  <Smartphone size={14} /> Android Power Menu
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
