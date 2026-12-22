import {
  AppWindow,
  Bluetooth,
  HardDrive,
  Monitor,
  Palette,
  Shield,
  Sliders,
  User,
  Volume2,
  Wifi,
} from 'lucide-react';
import type { AppId } from '../../types/os';

interface ControlPanelAppProps {
  onOpenSettings: (section: string) => void;
  onOpenApp: (appId: AppId) => void;
}

const ITEMS = [
  { label: 'System & Performance', desc: 'RAM saver, battery, Android settings', icon: Sliders, section: 'system' },
  { label: 'Personalization', desc: 'Themes, wallpapers, accent color, taskbar', icon: Palette, section: 'personalization' },
  { label: 'Network & Internet', desc: 'Wi-Fi, airplane mode, wireless tools', icon: Wifi, section: 'network' },
  { label: 'Bluetooth & Devices', desc: 'Pair mice, keyboards, and headphones', icon: Bluetooth, section: 'bluetooth' },
  { label: 'Display & Scaling', desc: 'Brightness overlay, night light, rotation', icon: Monitor, section: 'display' },
  { label: 'Sound Mixer', desc: 'Master volume and mute controls', icon: Volume2, section: 'sound' },
  { label: 'Storage Management', desc: 'Usage, Recycle Bin, File Explorer', icon: HardDrive, section: 'storage' },
  { label: 'Default Launcher & Apps', desc: 'Home app setup and hidden apps', icon: AppWindow, section: 'apps' },
  { label: 'User Accounts', desc: 'Local profile name, email, avatar', icon: User, section: 'accounts' },
  { label: 'Privacy & Reset', desc: 'Local data storage and shell reset', icon: Shield, section: 'privacy' },
];

export function ControlPanelApp({ onOpenSettings, onOpenApp }: ControlPanelAppProps) {
  return (
    <div className="h-full overflow-y-auto bg-white p-6 text-slate-900 dark:bg-[#191d24] dark:text-slate-100">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Control Panel</h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Adjust system settings and jump directly to launcher management utilities.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenApp('sysinfo')}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium dark:border-white/15"
        >
          System Information
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.section}
              type="button"
              onClick={() => onOpenSettings(item.section)}
              className="flex items-start gap-3 rounded-xl border border-slate-200 p-3.5 text-left transition-colors hover:border-[var(--nexus-accent)] hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/6"
            >
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg nexus-accent-soft-bg nexus-accent-text">
                <Icon size={18} />
              </span>
              <div>
                <div className="text-sm font-medium">{item.label}</div>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{item.desc}</div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
