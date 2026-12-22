import { useMemo, useState } from 'react';
import { FileText, Search, Settings, Smartphone, X } from 'lucide-react';
import { APP_LIST } from '../constants/apps';
import type { AndroidAppEntry, AppId, DesktopItem, FileNode } from '../types/os';
import { formatBytes, searchFiles } from '../utils/filesystem';
import { AppIcon } from './AppIcon';

const SETTINGS_TOPICS = [
  { id: 'system', label: 'System & Performance' },
  { id: 'hardware', label: 'CPU, GPU, RAM & Hardware' },
  { id: 'personalization', label: 'Personalization & Upload Wallpaper' },
  { id: 'apps', label: 'Applications & Default Launcher' },
  { id: 'accounts', label: 'Accounts & Local Profile' },
  { id: 'time', label: 'Time, Language & 24h Clock' },
  { id: 'network', label: 'Network & Internet' },
  { id: 'bluetooth', label: 'Bluetooth & Devices' },
  { id: 'sound', label: 'Sound & Volume' },
  { id: 'display', label: 'Display & Brightness' },
  { id: 'storage', label: 'Storage & Cleanup' },
  { id: 'accessibility', label: 'Accessibility & Font Scaling' },
  { id: 'privacy', label: 'Privacy & Security' },
  { id: 'updates', label: 'Updates & GitHub Cloud APK Build' },
  { id: 'gaming', label: 'Gaming Mode' },
  { id: 'about', label: 'About NEXUS OS' },
];

interface SearchOverlayProps {
  initialQuery?: string;
  files: FileNode[];
  desktopItems: DesktopItem[];
  androidApps: AndroidAppEntry[];
  onClose: () => void;
  onOpenApp: (appId: AppId, param?: string) => void;
  onOpenAndroidApp: (app: AndroidAppEntry) => void;
}

export function SearchOverlay({
  initialQuery = '',
  files,
  desktopItems,
  androidApps,
  onClose,
  onOpenApp,
  onOpenAndroidApp,
}: SearchOverlayProps) {
  const [query, setQuery] = useState(initialQuery);
  const [filter, setFilter] = useState<'all' | 'apps' | 'files' | 'settings'>('all');

  const q = query.trim().toLowerCase();

  const matchingApps = useMemo(() => {
    if (!q) return APP_LIST.slice(0, 6);
    return APP_LIST.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.keywords.some((k) => k.includes(q))
    );
  }, [q]);

  const matchingAndroid = useMemo(() => {
    if (!q) return androidApps.slice(0, 3);
    return androidApps.filter(
      (a) =>
        a.label.toLowerCase().includes(q) || a.packageName.toLowerCase().includes(q)
    );
  }, [q, androidApps]);

  const matchingFiles = useMemo(() => {
    if (!q) return files.filter((f) => !f.trashed && f.type === 'file').slice(0, 4);
    return searchFiles(files, q).slice(0, 8);
  }, [q, files]);

  const matchingShortcuts = useMemo(() => {
    if (!q) return [];
    return desktopItems.filter((i) => i.label.toLowerCase().includes(q));
  }, [q, desktopItems]);

  const matchingSettings = useMemo(() => {
    if (!q) return SETTINGS_TOPICS.slice(0, 4);
    return SETTINGS_TOPICS.filter((s) => s.label.toLowerCase().includes(q));
  }, [q]);

  return (
    <div
      className="fixed inset-0 z-[8550]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="Universal Search"
        className="nexus-glass-strong animate-nexus-panel fixed bottom-14 left-1/2 flex max-h-[calc(100vh-80px)] w-[min(620px,calc(100vw-24px))] -translate-x-1/2 flex-col overflow-hidden rounded-xl border border-slate-300/70 shadow-2xl dark:border-white/12"
      >
        <div className="border-b border-slate-200/80 p-4 dark:border-white/10">
          <div className="flex items-center gap-2.5 rounded-full border border-slate-300/90 bg-white px-4 py-2 dark:border-white/15 dark:bg-black/30">
            <Search size={16} className="nexus-accent-text" />
            <input
              autoFocus
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search installed apps, files, shortcuts, or settings"
              aria-label="Universal search query"
              className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery('')}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div className="mt-3 flex items-center gap-1.5">
            {(['all', 'apps', 'files', 'settings'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors ${
                  filter === tab
                    ? 'nexus-accent-bg text-white'
                    : 'text-slate-600 hover:bg-black/6 dark:text-slate-300 dark:hover:bg-white/10'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
          {(filter === 'all' || filter === 'apps') && matchingApps.length > 0 && (
            <div>
              <h3 className="mb-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Built-in Apps
              </h3>
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {matchingApps.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => {
                      onOpenApp(app.id);
                      onClose();
                    }}
                    className="flex items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-black/6 dark:hover:bg-white/10"
                  >
                    <AppIcon appId={app.id} size={30} />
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
            </div>
          )}

          {(filter === 'all' || filter === 'apps') && matchingAndroid.length > 0 && (
            <div>
              <h3 className="mb-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Android Packages (Bridge)
              </h3>
              <div className="space-y-1">
                {matchingAndroid.map((app) => (
                  <button
                    key={app.packageName}
                    type="button"
                    onClick={() => {
                      onOpenAndroidApp(app);
                      onClose();
                    }}
                    className="flex w-full items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-black/6 dark:hover:bg-white/10"
                  >
                    {app.iconBase64 ? (
                      <img
                        src={app.iconBase64}
                        alt=""
                        aria-hidden="true"
                        className="h-8 w-8 shrink-0 rounded-lg object-cover"
                      />
                    ) : (
                      <span
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold text-white"
                        style={{ backgroundColor: app.iconBg }}
                      >
                        {app.initials}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-medium text-slate-900 dark:text-slate-100">
                        {app.label}
                      </div>
                      <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                        {app.packageName}
                      </div>
                    </div>
                    <Smartphone size={14} className="text-slate-400" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {(filter === 'all' || filter === 'files') && matchingFiles.length > 0 && (
            <div>
              <h3 className="mb-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Files & Storage
              </h3>
              <div className="space-y-1">
                {matchingFiles.map((file) => (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => {
                      if (file.type === 'folder') onOpenApp('explorer', file.id);
                      else if (file.mimeType.startsWith('image/')) onOpenApp('photos', file.id);
                      else onOpenApp('notepad', file.id);
                      onClose();
                    }}
                    className="flex w-full items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-black/6 dark:hover:bg-white/10"
                  >
                    <FileText size={16} className="shrink-0 text-slate-500" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-medium text-slate-900 dark:text-slate-100">
                        {file.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {file.type === 'folder' ? 'Folder' : formatBytes(file.size)}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {(filter === 'all' || filter === 'settings') && matchingSettings.length > 0 && (
            <div>
              <h3 className="mb-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Settings
              </h3>
              <div className="space-y-1">
                {matchingSettings.map((topic) => (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => {
                      onOpenApp('settings', topic.id);
                      onClose();
                    }}
                    className="flex w-full items-center gap-3 rounded-lg p-2 text-left text-xs text-slate-900 transition-colors hover:bg-black/6 dark:text-slate-100 dark:hover:bg-white/10"
                  >
                    <Settings size={15} className="text-slate-500" />
                    <span>{topic.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchingShortcuts.length > 0 && filter === 'all' && (
            <div>
              <h3 className="mb-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Desktop Shortcuts
              </h3>
              <div className="space-y-1">
                {matchingShortcuts.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.appId) onOpenApp(item.appId);
                      else if (item.targetPath) onOpenApp('explorer', item.targetPath);
                      onClose();
                    }}
                    className="flex w-full items-center gap-3 rounded-lg p-2 text-left text-xs hover:bg-black/6 dark:hover:bg-white/10"
                  >
                    <AppIcon appId={item.appId ?? 'folder'} size={22} />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
