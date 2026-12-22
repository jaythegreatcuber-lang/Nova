import { useEffect, useState } from 'react';
import {
  BatteryCharging,
  BatteryFull,
  BatteryLow,
  BatteryMedium,
  Bell,
  Layers,
  Search,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { APPS } from '../constants/apps';
import type { AppId, BatteryStatusInfo, OSSettings, WindowState } from '../types/os';
import { AppIcon, NexusStartGlyph } from './AppIcon';

interface TaskbarProps {
  settings: OSSettings;
  windows: WindowState[];
  activeDesktopId: string;
  focusedInstanceId: string | null;
  unreadNotifications: number;
  battery: BatteryStatusInfo;
  startOpen: boolean;
  searchOpen: boolean;
  taskViewOpen: boolean;
  quickSettingsOpen: boolean;
  notificationsOpen: boolean;
  onToggleStart: () => void;
  onToggleSearch: () => void;
  onToggleTaskView: () => void;
  onToggleQuickSettings: () => void;
  onToggleNotifications: () => void;
  onTaskbarAppClick: (appId: AppId) => void;
  onShowDesktop: () => void;
}

export function Taskbar({
  settings,
  windows,
  activeDesktopId,
  focusedInstanceId,
  unreadNotifications,
  battery,
  startOpen,
  searchOpen,
  taskViewOpen,
  quickSettingsOpen,
  notificationsOpen,
  onToggleStart,
  onToggleSearch,
  onToggleTaskView,
  onToggleQuickSettings,
  onToggleNotifications,
  onTaskbarAppClick,
  onShowDesktop,
}: TaskbarProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 10000);
    return () => window.clearInterval(id);
  }, []);

  const visibleWindows = windows.filter((w) => w.desktopId === activeDesktopId);
  const runningAppIds = Array.from(new Set(visibleWindows.map((w) => w.appId)));
  const combinedApps = Array.from(
    new Set([...settings.pinnedTaskbarApps, ...runningAppIds])
  ).filter((id) => !settings.hiddenAppIds.includes(id));

  const timeStr = now.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
    hour12: !settings.clock24h,
  });
  const dateStr = now.toLocaleDateString([], { month: 'numeric', day: 'numeric', year: 'numeric' });

  const BatteryIcon = battery.charging
    ? BatteryCharging
    : battery.level <= 20
    ? BatteryLow
    : battery.level <= 60
    ? BatteryMedium
    : BatteryFull;

  return (
    <footer
      role="navigation"
      aria-label="Taskbar"
      className={`nexus-glass fixed bottom-0 left-0 right-0 z-[9000] flex h-12 items-center border-t border-slate-300/60 px-2 dark:border-white/10 ${
        settings.taskbarAlign === 'center' ? 'justify-between' : 'justify-between'
      }`}
    >
      {/* Left spacer when centered (desktop/tablet) */}
      {settings.taskbarAlign === 'center' && <div className="hidden w-40 shrink-0 md:block" />}

      {/* Main App Bar */}
      <div
        className={`flex min-w-0 items-center gap-1 overflow-x-auto no-scrollbar ${
          settings.taskbarAlign === 'center' ? 'md:justify-center' : 'flex-1 justify-start'
        }`}
      >
        <button
          type="button"
          onClick={onToggleStart}
          aria-label="Start menu"
          aria-expanded={startOpen}
          className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md transition-colors ${
            startOpen
              ? 'bg-black/10 dark:bg-white/15'
              : 'hover:bg-black/6 dark:hover:bg-white/10'
          }`}
        >
          <NexusStartGlyph size={20} />
        </button>

        {settings.showSearchOnTaskbar && (
          <button
            type="button"
            onClick={onToggleSearch}
            aria-label="Search apps and files"
            aria-expanded={searchOpen}
            className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-3 text-xs transition-colors ${
              searchOpen
                ? 'border-[var(--nexus-accent)] bg-white text-slate-900 dark:bg-white/15 dark:text-white'
                : 'border-slate-300/80 bg-white/75 text-slate-600 hover:bg-white dark:border-white/12 dark:bg-white/8 dark:text-slate-300 dark:hover:bg-white/12'
            }`}
          >
            <Search size={14} />
            <span className="hidden sm:inline whitespace-nowrap">Search</span>
          </button>
        )}

        {settings.showTaskViewOnTaskbar && (
          <button
            type="button"
            onClick={onToggleTaskView}
            aria-label="Task View and virtual desktops"
            aria-expanded={taskViewOpen}
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-slate-700 transition-colors dark:text-slate-200 ${
              taskViewOpen
                ? 'bg-black/10 dark:bg-white/15'
                : 'hover:bg-black/6 dark:hover:bg-white/10'
            }`}
          >
            <Layers size={18} />
          </button>
        )}

        <div className="mx-1 h-5 w-px shrink-0 bg-slate-400/30 dark:bg-white/15" />

        {combinedApps.map((appId) => {
          const def = APPS[appId];
          const appWindows = visibleWindows.filter((w) => w.appId === appId);
          const isRunning = appWindows.length > 0;
          const isFocused = appWindows.some((w) => w.instanceId === focusedInstanceId && !w.isMinimized);

          return (
            <button
              key={appId}
              type="button"
              onClick={() => onTaskbarAppClick(appId)}
              title={def.title}
              aria-label={`${def.title}${isRunning ? ' (running)' : ''}`}
              className={`relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md transition-colors ${
                isFocused
                  ? 'bg-black/10 dark:bg-white/16'
                  : 'hover:bg-black/6 dark:hover:bg-white/10'
              }`}
            >
              <AppIcon appId={appId} size={24} />
              {isRunning && (
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0.5 h-0.5 rounded-full transition-all ${
                    isFocused ? 'w-4 nexus-accent-bg' : 'w-1.5 bg-slate-500 dark:bg-slate-300'
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* System Tray */}
      <div className="flex shrink-0 items-center gap-0.5 pl-1">
        <button
          type="button"
          onClick={onToggleQuickSettings}
          aria-label="Quick settings"
          aria-expanded={quickSettingsOpen}
          className={`inline-flex h-9 items-center gap-2 rounded-md px-2 text-slate-700 transition-colors dark:text-slate-200 ${
            quickSettingsOpen ? 'bg-black/10 dark:bg-white/15' : 'hover:bg-black/6 dark:hover:bg-white/10'
          }`}
        >
          {settings.wifiEnabled && !settings.airplaneMode ? (
            <Wifi size={15} />
          ) : (
            <WifiOff size={15} className="opacity-60" />
          )}
          {settings.muted || settings.volume === 0 ? (
            <VolumeX size={15} className="opacity-60" />
          ) : (
            <Volume2 size={15} />
          )}
          <span className="hidden items-center gap-1 sm:inline-flex">
            <BatteryIcon size={16} />
            <span className="text-[11px] font-medium tabular-nums">{battery.level}%</span>
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleNotifications}
          aria-label="Notification center and clock"
          aria-expanded={notificationsOpen}
          className={`relative inline-flex h-9 items-center gap-2 rounded-md px-2.5 text-right transition-colors ${
            notificationsOpen ? 'bg-black/10 dark:bg-white/15' : 'hover:bg-black/6 dark:hover:bg-white/10'
          }`}
        >
          <span className="flex flex-col leading-tight">
            <span className="text-[11px] font-medium tabular-nums text-slate-900 dark:text-slate-100">
              {timeStr}
            </span>
            <span className="hidden text-[10px] tabular-nums text-slate-600 dark:text-slate-300 sm:block">
              {dateStr}
            </span>
          </span>
          {unreadNotifications > 0 && (
            <span className="inline-flex h-4 min-w-[16px] shrink-0 items-center justify-center rounded-full nexus-accent-bg px-1 text-[10px] font-semibold leading-none text-white">
              {unreadNotifications}
            </span>
          )}
          {unreadNotifications === 0 && (
            <Bell size={13} className="hidden text-slate-500 dark:text-slate-400 sm:block" />
          )}
        </button>

        <button
          type="button"
          onClick={onShowDesktop}
          aria-label="Show desktop"
          title="Show desktop"
          className="ml-1 hidden h-8 w-2 shrink-0 rounded-sm border-l border-slate-400/35 transition-colors hover:bg-black/10 dark:border-white/20 dark:hover:bg-white/15 sm:block"
        />
      </div>
    </footer>
  );
}
