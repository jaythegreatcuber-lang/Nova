import { useEffect, useState } from 'react';
import { Check, Eye, EyeOff, Pin, PinOff, Plus, RefreshCw, Search, Smartphone } from 'lucide-react';
import { APP_LIST } from '../../constants/apps';
import type { AndroidAppEntry, AppId, OSSettings } from '../../types/os';
import {
  getAndroidCapabilities,
  launchAndroidApp,
  requestDefaultHomeLauncher,
  type BridgeCapabilities,
} from '../../utils/androidBridge';
import { AppIcon } from '../AppIcon';

interface AppManagerAppProps {
  settings: OSSettings;
  androidApps: AndroidAppEntry[];
  desktopPackageNames?: string[];
  onOpenApp: (appId: AppId) => void;
  onTogglePinTaskbar: (appId: AppId) => void;
  onToggleHideApp: (appId: AppId) => void;
  onAddDesktopShortcut: (appId: AppId) => void;
  onAddAndroidShortcut?: (app: AndroidAppEntry) => void;
  onRefreshAndroidApps?: () => Promise<void> | void;
  onNotify: (title: string, body: string) => void;
}

export function AppManagerApp({
  settings,
  androidApps,
  desktopPackageNames = [],
  onOpenApp,
  onTogglePinTaskbar,
  onToggleHideApp,
  onAddDesktopShortcut,
  onAddAndroidShortcut,
  onRefreshAndroidApps,
  onNotify,
}: AppManagerAppProps) {
  const [tab, setTab] = useState<'android' | 'system'>('android');
  const [query, setQuery] = useState('');
  const [caps, setCaps] = useState<BridgeCapabilities | null>(null);
  const [lastLaunchMsg, setLastLaunchMsg] = useState<string | null>(null);

  useEffect(() => {
    getAndroidCapabilities().then(setCaps).catch(() => {});
  }, []);

  const q = query.trim().toLowerCase();

  const filteredAndroid = androidApps.filter(
    (a) => !q || a.label.toLowerCase().includes(q) || a.packageName.toLowerCase().includes(q)
  );
  const filteredSystem = APP_LIST.filter(
    (a) => !q || a.title.toLowerCase().includes(q) || a.category.toLowerCase().includes(q)
  );

  const handleLaunchAndroid = async (app: AndroidAppEntry, mode: 'freeform' | 'split' | 'fullscreen') => {
    const res = await launchAndroidApp(app, mode, mode === 'split' ? 'right' : undefined);
    setLastLaunchMsg(res.message);
    onNotify(app.label, res.message);
  };

  return (
    <div className="flex h-full flex-col bg-white text-slate-900 dark:bg-[#191d24] dark:text-slate-100">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs dark:border-white/10 dark:bg-[#141820]">
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setTab('android')}
            className={`rounded-md px-3 py-1.5 font-medium ${
              tab === 'android' ? 'nexus-accent-bg text-white' : 'hover:bg-slate-200/70 dark:hover:bg-white/10'
            }`}
          >
            Android Apps ({androidApps.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('system')}
            className={`rounded-md px-3 py-1.5 font-medium ${
              tab === 'system' ? 'nexus-accent-bg text-white' : 'hover:bg-slate-200/70 dark:hover:bg-white/10'
            }`}
          >
            System Apps ({APP_LIST.length})
          </button>
        </div>

        <div className="ml-auto flex items-center gap-1.5">
          {tab === 'android' && onRefreshAndroidApps && (
            <button
              type="button"
              onClick={() => onRefreshAndroidApps()}
              aria-label="Refresh installed Android apps"
              title="Refresh installed Android apps"
              className="rounded-md border border-slate-300 bg-white p-1.5 text-slate-600 hover:bg-slate-100 dark:border-white/15 dark:bg-black/30 dark:text-slate-300 dark:hover:bg-white/10"
            >
              <RefreshCw size={13} />
            </button>
          )}
          <div className="flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 dark:border-white/15 dark:bg-black/30">
            <Search size={13} className="text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter apps..."
              aria-label="Filter apps"
              className="w-36 bg-transparent text-xs focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Capability Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-100/70 px-4 py-2 text-[11px] dark:border-white/10 dark:bg-white/5">
        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
          <Smartphone size={14} className="shrink-0 nexus-accent-text" />
          <span>
            {caps?.runtimeLabel ?? 'Checking Android bridge...'} ·{' '}
            {caps?.supportsFreeform
              ? 'Freeform windowing available'
              : 'Split-screen / Launch intents active (enable Freeform in SM-T225 Developer Options)'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => requestDefaultHomeLauncher().then((m) => onNotify('Default Launcher', m))}
          className="font-medium nexus-accent-text hover:underline whitespace-nowrap"
        >
          Set default launcher
        </button>
      </div>

      {lastLaunchMsg && (
        <div className="border-b border-sky-500/20 bg-sky-500/10 px-4 py-2 text-[11px] text-sky-900 dark:text-sky-200">
          {lastLaunchMsg}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {tab === 'android' ? (
          <div className="space-y-2">
            {filteredAndroid.map((app) => (
              <div
                key={app.packageName}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-xs dark:border-white/10"
              >
                <div className="flex min-w-0 items-center gap-3">
                  {app.iconBase64 ? (
                    <img
                      src={app.iconBase64}
                      alt=""
                      aria-hidden="true"
                      className="h-10 w-10 shrink-0 rounded-xl object-cover shadow-sm"
                    />
                  ) : (
                    <span
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-semibold text-white"
                      style={{ backgroundColor: app.iconBg }}
                    >
                      {app.initials}
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{app.label}</div>
                    <div className="truncate text-[11px] text-slate-500">
                      {app.packageName} · v{app.version} ·{' '}
                      {app.supportsFreeform
                        ? 'Freeform compatible'
                        : app.supportsMultiWindow
                        ? 'Split-screen only'
                        : 'Fullscreen only'}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap shrink-0 items-center gap-1.5">
                  {onAddAndroidShortcut && (() => {
                    const alreadyAdded = desktopPackageNames.includes(app.packageName);
                    return (
                      <button
                        type="button"
                        onClick={() => onAddAndroidShortcut(app)}
                        aria-label={`Add ${app.label} shortcut to homescreen`}
                        className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 font-medium transition-colors ${
                          alreadyAdded
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                            : 'border-slate-300 hover:bg-slate-100 dark:border-white/15 dark:hover:bg-white/10'
                        }`}
                      >
                        {alreadyAdded ? <Check size={12} /> : <Plus size={12} />}
                        <span>{alreadyAdded ? 'On Home' : 'Add to Home'}</span>
                      </button>
                    );
                  })()}
                  <button
                    type="button"
                    onClick={() => handleLaunchAndroid(app, 'freeform')}
                    className="nexus-accent-bg rounded-md px-2.5 py-1.5 font-medium text-white"
                  >
                    Freeform
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLaunchAndroid(app, 'split')}
                    className="rounded-md border border-slate-300 px-2.5 py-1.5 font-medium dark:border-white/15"
                  >
                    Split
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLaunchAndroid(app, 'fullscreen')}
                    className="rounded-md border border-slate-300 px-2.5 py-1.5 font-medium dark:border-white/15"
                  >
                    Full
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-1.5">
            {filteredSystem.map((app) => {
              const pinned = settings.pinnedTaskbarApps.includes(app.id);
              const hidden = settings.hiddenAppIds.includes(app.id);
              return (
                <div
                  key={app.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-3 py-2.5 text-xs dark:border-white/10"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <AppIcon appId={app.id} size={32} />
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{app.title}</div>
                      <div className="truncate text-[11px] text-slate-500">
                        {app.category} · ~{app.estimatedRamMb} MB RAM
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenApp(app.id)}
                      className="rounded-md border border-slate-300 px-2.5 py-1 font-medium dark:border-white/15"
                    >
                      Open
                    </button>
                    <button
                      type="button"
                      aria-label={pinned ? `Unpin ${app.title}` : `Pin ${app.title}`}
                      onClick={() => onTogglePinTaskbar(app.id)}
                      className="rounded-md p-1.5 hover:bg-slate-100 dark:hover:bg-white/10"
                    >
                      {pinned ? <PinOff size={14} /> : <Pin size={14} />}
                    </button>
                    <button
                      type="button"
                      aria-label={`Add ${app.title} shortcut`}
                      onClick={() => onAddDesktopShortcut(app.id)}
                      className="rounded-md p-1.5 hover:bg-slate-100 dark:hover:bg-white/10"
                    >
                      <Plus size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label={hidden ? `Show ${app.title}` : `Hide ${app.title}`}
                      onClick={() => onToggleHideApp(app.id)}
                      className="rounded-md p-1.5 hover:bg-slate-100 dark:hover:bg-white/10"
                    >
                      {hidden ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
