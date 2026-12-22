import {
  BatteryCharging,
  BatteryMedium,
  Bluetooth,
  Lock,
  Moon,
  Plane,
  Settings,
  Sun,
  Volume2,
  VolumeX,
  Wifi,
  Zap,
} from 'lucide-react';
import type { BatteryStatusInfo, OSSettings } from '../types/os';
import { openAndroidSystemSettings } from '../utils/androidBridge';

interface QuickSettingsProps {
  settings: OSSettings;
  battery: BatteryStatusInfo;
  onUpdate: (patch: Partial<OSSettings>) => void;
  onOpenSettings: (section: string) => void;
  onNotify: (title: string, body: string) => void;
  onClose: () => void;
}

export function QuickSettings({
  settings,
  battery,
  onUpdate,
  onOpenSettings,
  onNotify,
  onClose,
}: QuickSettingsProps) {
  const tiles = [
    {
      id: 'wifi',
      label: 'Wi-Fi',
      sub: settings.wifiEnabled && !settings.airplaneMode ? 'Connected' : 'Off',
      active: settings.wifiEnabled && !settings.airplaneMode,
      icon: Wifi,
      onClick: () => {
        const next = !settings.wifiEnabled;
        onUpdate({ wifiEnabled: next, airplaneMode: next ? false : settings.airplaneMode });
        openAndroidSystemSettings('android.settings.WIFI_SETTINGS').catch(() => {});
      },
    },
    {
      id: 'bt',
      label: 'Bluetooth',
      sub: settings.bluetoothEnabled && !settings.airplaneMode ? 'Ready' : 'Off',
      active: settings.bluetoothEnabled && !settings.airplaneMode,
      icon: Bluetooth,
      onClick: () => {
        const next = !settings.bluetoothEnabled;
        onUpdate({ bluetoothEnabled: next });
        openAndroidSystemSettings('android.settings.BLUETOOTH_SETTINGS').catch(() => {});
      },
    },
    {
      id: 'airplane',
      label: 'Airplane',
      sub: settings.airplaneMode ? 'On' : 'Off',
      active: settings.airplaneMode,
      icon: Plane,
      onClick: () => {
        const next = !settings.airplaneMode;
        onUpdate({
          airplaneMode: next,
          wifiEnabled: next ? false : true,
          bluetoothEnabled: next ? false : settings.bluetoothEnabled,
        });
        onNotify(
          'Airplane Mode',
          next ? 'Enabled in launcher quick controls. Android APK opens system radio dialog.' : 'Turned off.'
        );
      },
    },
    {
      id: 'theme',
      label: settings.theme === 'dark' ? 'Dark Mode' : 'Light Mode',
      sub: settings.theme === 'dark' ? 'Active' : 'Active',
      active: settings.theme === 'dark',
      icon: settings.theme === 'dark' ? Moon : Sun,
      onClick: () => {
        const nextTheme = settings.theme === 'dark' ? 'light' : 'dark';
        const nextWall =
          nextTheme === 'dark' && settings.wallpaperId === 'bloom-light'
            ? 'bloom-dark'
            : nextTheme === 'light' && settings.wallpaperId === 'bloom-dark'
            ? 'bloom-light'
            : settings.wallpaperId;
        onUpdate({ theme: nextTheme, wallpaperId: nextWall });
      },
    },
    {
      id: 'saver',
      label: 'RAM Saver',
      sub: settings.performanceMode ? 'On (3GB)' : 'Standard',
      active: settings.performanceMode,
      icon: Zap,
      onClick: () => onUpdate({ performanceMode: !settings.performanceMode, animationsEnabled: settings.performanceMode }),
    },
    {
      id: 'rotation',
      label: 'Rotate Lock',
      sub: settings.rotationLocked ? 'Locked' : 'Auto',
      active: settings.rotationLocked,
      icon: Lock,
      onClick: () => onUpdate({ rotationLocked: !settings.rotationLocked }),
    },
  ];

  return (
    <div
      className="fixed inset-0 z-[8550]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="Quick settings"
        className="nexus-glass-strong animate-nexus-panel fixed bottom-14 right-3 w-[min(352px,calc(100vw-24px))] overflow-hidden rounded-xl border border-slate-300/70 shadow-2xl dark:border-white/12"
      >
        <div className="p-4">
          <div className="grid grid-cols-3 gap-2.5">
            {tiles.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={t.onClick}
                  aria-pressed={t.active}
                  className="group flex flex-col items-center gap-1.5 text-center"
                >
                  <span
                    className={`inline-flex h-12 w-full items-center justify-center rounded-lg border transition-colors ${
                      t.active
                        ? 'nexus-accent-bg border-transparent text-white'
                        : 'border-slate-300/80 bg-white/70 text-slate-800 hover:bg-white dark:border-white/10 dark:bg-white/8 dark:text-slate-100 dark:hover:bg-white/14'
                    }`}
                  >
                    <Icon size={18} />
                  </span>
                  <span className="text-[11px] font-medium leading-tight text-slate-800 dark:text-slate-100">
                    {t.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Sliders */}
          <div className="mt-5 space-y-4">
            <div className="flex items-center gap-3">
              <Sun size={16} className="shrink-0 text-slate-600 dark:text-slate-300" />
              <input
                type="range"
                min={30}
                max={100}
                value={settings.brightness}
                aria-label="Screen brightness"
                onChange={(e) => onUpdate({ brightness: Number(e.target.value) })}
                className="nexus-slider flex-1"
              />
              <span className="w-9 text-right text-[11px] font-medium tabular-nums text-slate-600 dark:text-slate-300">
                {settings.brightness}%
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label={settings.muted ? 'Unmute volume' : 'Mute volume'}
                onClick={() => onUpdate({ muted: !settings.muted })}
                className="shrink-0 text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
              >
                {settings.muted || settings.volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={settings.muted ? 0 : settings.volume}
                aria-label="System volume"
                onChange={(e) => onUpdate({ volume: Number(e.target.value), muted: false })}
                className="nexus-slider flex-1"
              />
              <span className="w-9 text-right text-[11px] font-medium tabular-nums text-slate-600 dark:text-slate-300">
                {settings.muted ? 0 : settings.volume}%
              </span>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-lg bg-black/[0.04] px-3 py-2 text-xs dark:bg-white/6">
              <span className="text-slate-700 dark:text-slate-200">Night Light warm tint</span>
              <input
                type="checkbox"
                checked={settings.nightLight}
                onChange={(e) => onUpdate({ nightLight: e.target.checked })}
                className="h-4 w-4 accent-[var(--nexus-accent)]"
              />
            </label>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-300/60 bg-black/[0.03] px-4 py-2.5 dark:border-white/10 dark:bg-black/25">
          <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200">
            {battery.charging ? <BatteryCharging size={16} /> : <BatteryMedium size={16} />}
            <span className="font-medium tabular-nums">{battery.level}%</span>
            <span className="text-slate-500 dark:text-slate-400">
              {battery.charging ? 'Charging' : battery.supported ? 'On battery' : 'Power estimate'}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSettings('display');
              }}
              className="rounded-md px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-black/8 dark:text-slate-300 dark:hover:bg-white/10"
            >
              Display
            </button>
            <button
              type="button"
              aria-label="Open all settings"
              onClick={() => {
                onClose();
                onOpenSettings('system');
              }}
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-700 hover:bg-black/8 dark:text-slate-200 dark:hover:bg-white/10"
            >
              <Settings size={15} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
