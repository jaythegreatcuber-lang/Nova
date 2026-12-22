import React, { useEffect, useMemo, useState } from 'react';
import {
  Accessibility,
  Activity,
  AppWindow,
  Bluetooth,
  Camera,
  Check,
  Clock,
  Copy,
  Cpu,
  Download,
  Gamepad2,
  HardDrive,
  Info,
  Monitor,
  Palette,
  Play,
  Plus,
  Search,
  Shield,
  Sliders,
  Trash2,
  Upload,
  User,
  Volume2,
  Wifi,
  Zap,
} from 'lucide-react';
import { ACCENT_PRESETS, APP_LIST, DEFAULT_SETTINGS, THEME_PRESETS, WALLPAPERS } from '../../constants/apps';
import type {
  AndroidAppEntry,
  AppId,
  BatteryStatusInfo,
  FileNode,
  GamingSettings,
  OSSettings,
} from '../../types/os';
import {
  getAndroidCapabilities,
  launchAndroidApp,
  openAndroidSystemSettings,
  openNotificationAccessSettings,
  requestDefaultHomeLauncher,
  type BridgeCapabilities,
} from '../../utils/androidBridge';
import { playChime } from '../../utils/audioSynth';
import { computeUsedStorage, formatBytes } from '../../utils/filesystem';
import { gatherHardwareReport, type HardwareReport } from '../../utils/hardwareInfo';
import { clearAllPersisted } from '../../utils/storage';
import { compressImageToDataUrl } from '../../utils/wallpaper';
import { PerformanceGraphs } from '../PerformanceGraphs';

const SECTIONS = [
  { id: 'system', label: 'System', keywords: 'power battery multitasking notifications recovery', icon: Sliders, color: '#0078d4' },
  { id: 'hardware', label: 'CPU, GPU & Hardware', keywords: 'cpu gpu graphics webgl ram memory processor chipset specs', icon: Cpu, color: '#0ea5e9' },
  { id: 'bluetooth', label: 'Bluetooth & Devices', keywords: 'mouse keyboard touch usb', icon: Bluetooth, color: '#2563eb' },
  { id: 'network', label: 'Network & Internet', keywords: 'wifi airplane speed connection', icon: Wifi, color: '#06b6d4' },
  { id: 'personalization', label: 'Personalization', keywords: 'wallpaper upload image background theme dark light accent taskbar icon', icon: Palette, color: '#a855f7' },
  { id: 'apps', label: 'Apps', keywords: 'launcher default home installed hidden', icon: AppWindow, color: '#3b82f6' },
  { id: 'accounts', label: 'Accounts', keywords: 'profile avatar photo name email', icon: User, color: '#0ea5e9' },
  { id: 'time', label: 'Time & Language', keywords: 'clock 24h timezone date locale region', icon: Clock, color: '#14b8a6' },
  { id: 'gaming', label: 'Gaming', keywords: 'game mode fps performance', icon: Gamepad2, color: '#8b5cf6' },
  { id: 'accessibility', label: 'Accessibility', keywords: 'font scale text size motion animations', icon: Accessibility, color: '#0284c7' },
  { id: 'privacy', label: 'Privacy & Security', keywords: 'permissions reset data notifications saf', icon: Shield, color: '#10b981' },
  { id: 'updates', label: 'Updates & APK', keywords: 'github build backup export version', icon: Download, color: '#22c55e' },
  { id: 'display', label: 'Display', keywords: 'brightness resolution hdr night light rotation', icon: Monitor, color: '#38bdf8' },
  { id: 'sound', label: 'Sound', keywords: 'volume mute audio speakers chime', icon: Volume2, color: '#6366f1' },
  { id: 'storage', label: 'Storage', keywords: 'disk space cleanup recycle bin quota', icon: HardDrive, color: '#f59e0b' },
  { id: 'about', label: 'About', keywords: 'device specifications windows sm-t225 version', icon: Info, color: '#64748b' },
];

interface SettingsAppProps {
  settings: OSSettings;
  files: FileNode[];
  battery: BatteryStatusInfo;
  androidApps?: AndroidAppEntry[];
  shellRamMb?: number;
  initialSection?: string;
  onUpdate: (patch: Partial<OSSettings>) => void;
  onNotify: (title: string, body: string) => void;
  onEmptyTrash: () => void;
  onOpenApp: (appId: AppId) => void;
  onRecoverMemory?: () => void;
  onAddAndroidShortcut?: (app: AndroidAppEntry) => void;
}

export function SettingsApp({
  settings,
  files,
  battery,
  androidApps = [],
  shellRamMb = 180,
  initialSection,
  onUpdate,
  onNotify,
  onEmptyTrash,
  onOpenApp,
  onRecoverMemory,
  onAddAndroidShortcut,
}: SettingsAppProps) {
  const [section, setSection] = useState(initialSection ?? settings.activeSettingsSection ?? 'system');
  const [searchQuery, setSearchQuery] = useState('');
  const [caps, setCaps] = useState<BridgeCapabilities | null>(null);
  const [hw, setHw] = useState<HardwareReport | null>(null);
  const [profileName, setProfileName] = useState(settings.profile.name);
  const [profileEmail, setProfileEmail] = useState(settings.profile.email);
  const [wallpaperBusy, setWallpaperBusy] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [copiedSpecs, setCopiedSpecs] = useState(false);
  const [nowClock, setNowClock] = useState(() => new Date());

  useEffect(() => {
    if (initialSection && SECTIONS.some((s) => s.id === initialSection)) {
      setSection(initialSection);
    }
  }, [initialSection]);

  useEffect(() => {
    getAndroidCapabilities().then(setCaps).catch(() => {});
    gatherHardwareReport().then(setHw).catch(() => {});
  }, []);

  useEffect(() => {
    if (section !== 'time') return;
    const id = window.setInterval(() => setNowClock(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [section]);

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return SECTIONS;
    return SECTIONS.filter(
      (s) => s.label.toLowerCase().includes(q) || s.keywords.includes(q)
    );
  }, [searchQuery]);

  const usedStorage = computeUsedStorage(files);
  const trashCount = files.filter((f) => f.trashed).length;

  const applyWallpaperFile = async (file: File) => {
    setWallpaperBusy(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, 1920, 0.84);
      onUpdate({ customWallpaperUrl: dataUrl, wallpaperId: 'custom' });
      onNotify('Wallpaper updated', `Applied "${file.name}" as your desktop wallpaper.`);
    } catch (err) {
      onNotify('Wallpaper error', err instanceof Error ? err.message : 'Unable to load image.');
    } finally {
      setWallpaperBusy(false);
    }
  };

  const handleUploadWallpaper = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) await applyWallpaperFile(file);
  };

  const handleUploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 320, 0.85);
      onUpdate({ profile: { ...settings.profile, avatarUrl: dataUrl } });
      onNotify('Profile photo updated', `Applied "${file.name}".`);
    } catch (err) {
      onNotify('Avatar error', err instanceof Error ? err.message : 'Unable to load image.');
    }
  };

  const handleExportBackup = () => {
    try {
      const blob = new Blob([JSON.stringify(settings, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'nexus-os-settings-backup.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onNotify('Backup exported', 'Saved nexus-os-settings-backup.json to downloads.');
    } catch {
      onNotify('Export error', 'Unable to export settings backup.');
    }
  };

  const handleCopySpecs = async () => {
    const text = [
      'NEXUS OS Desktop Launcher — Device Specifications',
      `CPU: ${hw?.cpuCores ?? 'Unknown'} (${hw?.cpuArch ?? 'Unknown'})`,
      `GPU: ${hw?.gpuRenderer ?? 'Unknown'} (${hw?.gpuVendor ?? 'Unknown'})`,
      `RAM: ${hw?.deviceMemoryGb ?? 'Unknown'} · Heap: ${hw?.jsHeapSummary ?? 'N/A'}`,
      `Display: ${hw?.screenInfo ?? 'Unknown'}`,
      `Storage: ${hw?.storageQuota ?? 'Unknown'}`,
      `Runtime: ${caps?.runtimeLabel ?? 'Web Preview'}`,
      'Target Device: Samsung Galaxy Tab A7 Lite (SM-T225 · 3GB RAM · 64GB)',
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSpecs(true);
      window.setTimeout(() => setCopiedSpecs(false), 2000);
      onNotify('Specs copied', 'Copied device specifications to clipboard.');
    } catch {
      onNotify('Copy failed', 'Clipboard permission was blocked by browser.');
    }
  };

  const renderToggleRow = (
    title: string,
    desc: string,
    checked: boolean,
    onChange: (val: boolean) => void
  ) => (
    <div
      onClick={() => onChange(!checked)}
      className="mb-1.5 flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-black/[0.06] bg-white px-4 py-3.5 transition-colors hover:bg-slate-50 dark:border-white/[0.07] dark:bg-[#2b2b2b] dark:hover:bg-[#323232]"
    >
      <div className="min-w-0">
        <div className="text-[13px] font-medium text-slate-900 dark:text-slate-100">{title}</div>
        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{desc}</div>
      </div>
      <div className="flex shrink-0 items-center gap-2.5">
        <span className="text-[11px] text-slate-500 dark:text-slate-300">
          {checked ? 'On' : 'Off'}
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-label={title}
          onClick={(e) => {
            e.stopPropagation();
            onChange(!checked);
          }}
          className={`relative inline-flex h-[20px] w-[40px] shrink-0 items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-[var(--nexus-accent)] ${
            checked
              ? 'border-transparent bg-[var(--nexus-accent)]'
              : 'border-slate-500/70 bg-transparent dark:border-slate-400/60'
          }`}
        >
          <span
            className={`inline-block h-[12px] w-[12px] rounded-full transition-transform ${
              checked
                ? 'translate-x-[23px] bg-white'
                : 'translate-x-[4px] bg-slate-600 dark:bg-slate-300'
            }`}
          />
        </button>
      </div>
    </div>
  );

  const renderSpecCard = (title: string, rows: Array<[string, string]>) => (
    <div className="rounded-lg border border-black/[0.06] bg-white p-4 dark:border-white/[0.07] dark:bg-[#2b2b2b]">
      <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
        {title}
      </h2>
      <div className="divide-y divide-slate-200/70 text-xs dark:divide-white/[0.06]">
        {rows.map(([label, value]) => (
          <div key={label} className="flex flex-wrap justify-between gap-2 py-2 first:pt-0 last:pb-0">
            <span className="text-slate-500 dark:text-slate-400">{label}</span>
            <span className="max-w-[65%] break-words text-right font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
              {value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="flex h-full flex-col bg-[#f3f3f3] text-slate-900 sm:flex-row dark:bg-[#202020] dark:text-slate-100">
      {/* Windows 11 Left Sidebar */}
      <aside className="flex shrink-0 flex-col border-b border-black/[0.06] bg-[#efefef]/90 px-2.5 py-2.5 sm:w-[248px] sm:border-b-0 sm:border-r dark:border-white/[0.06] dark:bg-[#1c1c1c]">
        {/* Windows 11 Profile Card */}
        <button
          type="button"
          onClick={() => {
            setSection('accounts');
            onUpdate({ activeSettingsSection: 'accounts' });
          }}
          className="mb-3 flex items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-black/[0.05] dark:hover:bg-white/[0.06]"
        >
          <img
            src={settings.profile.avatarUrl}
            alt={settings.profile.name}
            referrerPolicy="no-referrer"
            className="h-11 w-11 shrink-0 rounded-full border border-white/20 object-cover shadow-sm"
          />
          <div className="min-w-0">
            <div className="truncate text-[13px] font-semibold leading-tight text-slate-900 dark:text-white">
              {settings.profile.name}
            </div>
            <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {settings.profile.email}
            </div>
          </div>
        </button>

        {/* Windows 11 Search Box */}
        <div className="mb-2.5 flex items-center gap-2 rounded-[5px] border border-black/[0.1] border-b-2 border-b-slate-400/60 bg-white px-2.5 py-1.5 focus-within:border-b-[var(--nexus-accent)] dark:border-white/[0.08] dark:border-b-white/30 dark:bg-[#2d2d2d]">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Find a setting"
            aria-label="Find a setting"
            className="w-full bg-transparent text-xs focus:outline-none"
          />
          <Search size={13} className="shrink-0 text-slate-400" />
        </div>

        {/* Category Nav */}
        <nav className="flex flex-row gap-0.5 overflow-x-auto sm:flex-1 sm:flex-col sm:overflow-y-auto">
          {filteredSections.map((s) => {
            const Icon = s.icon;
            const active = section === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setSection(s.id);
                  onUpdate({ activeSettingsSection: s.id });
                }}
                className={`relative flex shrink-0 items-center gap-3 rounded-[5px] px-3 py-2 text-left text-[12.5px] whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-black/[0.06] font-medium text-slate-900 dark:bg-white/[0.08] dark:text-white'
                    : 'text-slate-700 hover:bg-black/[0.04] dark:text-slate-300 dark:hover:bg-white/[0.05]'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-1/2 hidden h-4 w-[3px] -translate-y-1/2 rounded-full bg-[var(--nexus-accent)] sm:block"
                  />
                )}
                <Icon size={15} style={{ color: s.color }} />
                <span>{s.label}</span>
              </button>
            );
          })}
          {filteredSections.length === 0 && (
            <div className="px-3 py-4 text-xs text-slate-500">No matching settings.</div>
          )}
        </nav>
      </aside>

      {/* Main Content */}
      <main className="min-w-0 flex-1 overflow-y-auto px-6 py-5 sm:px-8">
        <div className="max-w-3xl">
          <div className="mb-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Settings &gt;
          </div>
          <h1 className="mb-5 text-[24px] font-semibold tracking-tight text-slate-900 dark:text-white">
            {SECTIONS.find((s) => s.id === section)?.label}
          </h1>

          {section === 'system' && (
            <div className="space-y-4">
              {renderSpecCard('System Overview', [
                ['CPU', hw?.cpuCores ?? 'Detecting...'],
                ['GPU', hw?.gpuRenderer ?? 'Detecting...'],
                ['Battery', `${battery.level}% ${battery.charging ? '(Charging)' : ''}`],
                ['Display', hw?.screenInfo ?? 'Detecting...'],
                ['Network', hw?.online ? `Online (${hw.networkType})` : 'Offline'],
              ])}

              <div>
                {renderToggleRow(
                  'Performance mode (3GB RAM saver)',
                  'Reduces heavy backdrop blur and animations for smooth multitasking on Galaxy Tab A7 Lite.',
                  settings.performanceMode,
                  (val) => onUpdate({ performanceMode: val, animationsEnabled: !val })
                )}
                {renderToggleRow(
                  'Battery saver',
                  'Lowers screen brightness to 75% and reduces decorative background updates.',
                  settings.batterySaver,
                  (val) =>
                    onUpdate({
                      batterySaver: val,
                      brightness: val ? Math.min(settings.brightness, 75) : settings.brightness,
                    })
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSection('hardware')}
                  className="nexus-accent-bg rounded-lg px-3.5 py-2 text-xs font-medium text-white"
                >
                  View CPU & GPU details
                </button>
                <button
                  type="button"
                  onClick={() => onOpenApp('taskmanager')}
                  className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium hover:bg-slate-100 dark:border-white/15 dark:hover:bg-white/10"
                >
                  Open Task Manager
                </button>
                <button
                  type="button"
                  onClick={() => openAndroidSystemSettings('android.settings.SETTINGS').then((m) => onNotify('Android Settings', m))}
                  className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium hover:bg-slate-100 dark:border-white/15 dark:hover:bg-white/10"
                >
                  Android System Settings
                </button>
              </div>
            </div>
          )}

          {section === 'hardware' && (
            <div className="space-y-4">
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Windows 11-style live status graphs plus detected hardware specs for your current device and the Galaxy Tab A7 Lite (SM-T225) profile.
              </p>

              <PerformanceGraphs shellRamMb={shellRamMb} />

              {renderSpecCard('Processor (CPU)', [
                ['Logical cores', hw?.cpuCores ?? 'Detecting...'],
                ['Architecture / Platform', hw?.cpuArch ?? 'Detecting...'],
                ['SM-T225 target chipset', 'MediaTek Helio P22T (MT8768T · 8× Cortex-A53)'],
              ])}

              {renderSpecCard('Graphics (GPU)', [
                ['GPU renderer (WebGL)', hw?.gpuRenderer ?? 'Detecting...'],
                ['GPU vendor', hw?.gpuVendor ?? 'Detecting...'],
                ['Graphics API', hw?.webglVersion ?? 'Detecting...'],
                ['Max texture size', hw?.maxTextureSize ?? 'Detecting...'],
                ['SM-T225 target GPU', 'PowerVR GE8320'],
              ])}

              {renderSpecCard('Memory (RAM) & Power', [
                ['Reported device memory', hw?.deviceMemoryGb ?? 'Detecting...'],
                ['JS heap usage', hw?.jsHeapSummary ?? 'Detecting...'],
                ['Battery status', `${battery.level}% ${battery.charging ? '· Charging' : ''} ${battery.supported ? '(Live API)' : '(Estimate)'}`],
                ['SM-T225 RAM budget', '3 GB physical RAM'],
              ])}

              {renderSpecCard('Display & Network Adapters', [
                ['Screen & viewport', hw?.screenInfo ?? 'Detecting...'],
                ['Color depth / HDR', hw ? `${hw.colorDepth} · ${hw.hdrSupport}` : 'Detecting...'],
                ['Connection status', hw?.online ? `Connected (${hw.networkType})` : 'Offline'],
                ['Estimated downlink / RTT', hw ? `${hw.networkDownlink} · ${hw.networkRtt}` : 'Detecting...'],
                ['Browser storage quota', hw?.storageQuota ?? 'Detecting...'],
              ])}

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => gatherHardwareReport().then(setHw).catch(() => {})}
                  className="nexus-accent-bg rounded-lg px-4 py-2 text-xs font-medium text-white"
                >
                  Refresh hardware scan
                </button>
                <button
                  type="button"
                  onClick={() => onOpenApp('sysinfo')}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium dark:border-white/15"
                >
                  Open System Information
                </button>
              </div>
            </div>
          )}

          {section === 'personalization' && (
            <div className="space-y-6">
              <div>
                <h2 className="mb-2.5 text-sm font-semibold">Appearance</h2>
                <div className="flex gap-2">
                  {(['dark', 'light'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => onUpdate({ theme: t })}
                      className={`rounded-lg border px-4 py-2 text-xs font-medium capitalize ${
                        settings.theme === t
                          ? 'nexus-accent-bg border-transparent text-white'
                          : 'border-slate-300 text-slate-700 dark:border-white/15 dark:text-slate-200'
                      }`}
                    >
                      {t} mode
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="mb-2.5 text-sm font-semibold">Upload Custom Wallpaper</h2>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={async (e) => {
                    e.preventDefault();
                    setDragActive(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) await applyWallpaperFile(file);
                  }}
                  className={`rounded-xl border-2 border-dashed p-4 transition-colors ${
                    dragActive
                      ? 'border-[var(--nexus-accent)] nexus-accent-soft-bg'
                      : 'border-slate-300 bg-slate-50/70 dark:border-white/15 dark:bg-white/[0.03]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold">
                        {wallpaperBusy ? 'Optimizing image...' : 'Use any photo from your device'}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        Supports JPG, PNG, WebP. Large photos are resized automatically so they stay fast on 3GB RAM.
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="nexus-accent-bg inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium text-white hover:opacity-95">
                        <Upload size={13} /> Upload wallpaper
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleUploadWallpaper}
                          className="hidden"
                        />
                      </label>
                      {settings.customWallpaperUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdate({ customWallpaperUrl: null, wallpaperId: WALLPAPERS[0].id })
                          }
                          aria-label="Remove custom wallpaper"
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 px-2.5 py-2 text-xs font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                        >
                          <Trash2 size={13} /> Remove
                        </button>
                      )}
                    </div>
                  </div>

                  {settings.customWallpaperUrl && (
                    <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-200/80 pt-3 dark:border-white/10">
                      <img
                        src={settings.customWallpaperUrl}
                        alt="Custom uploaded wallpaper preview"
                        className="h-20 w-36 rounded-lg border border-slate-300 object-cover dark:border-white/15"
                      />
                      <div className="space-y-1 text-xs">
                        <div className="font-medium">Active custom wallpaper</div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] text-slate-500">Fit:</span>
                          {(['cover', 'contain', 'fill'] as const).map((fit) => (
                            <button
                              key={fit}
                              type="button"
                              onClick={() => onUpdate({ wallpaperFit: fit })}
                              className={`rounded-md border px-2 py-0.5 text-[11px] capitalize ${
                                (settings.wallpaperFit ?? 'cover') === fit
                                  ? 'nexus-accent-bg border-transparent text-white'
                                  : 'border-slate-300 dark:border-white/15'
                              }`}
                            >
                              {fit === 'cover' ? 'Fill' : fit === 'contain' ? 'Fit' : 'Stretch'}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <h2 className="mb-2.5 text-sm font-semibold">Preset Wallpapers</h2>
                <div className="grid grid-cols-2 gap-3">
                  {WALLPAPERS.map((w) => (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => onUpdate({ wallpaperId: w.id, customWallpaperUrl: null })}
                      className={`overflow-hidden rounded-xl border text-left transition-all ${
                        settings.wallpaperId === w.id && !settings.customWallpaperUrl
                          ? 'border-[var(--nexus-accent)] ring-2 ring-[var(--nexus-accent)]/30'
                          : 'border-slate-200 dark:border-white/12'
                      }`}
                    >
                      <img
                        src={w.url}
                        alt={w.name}
                        referrerPolicy="no-referrer"
                        className="aspect-video w-full object-cover"
                      />
                      <div className="px-2.5 py-1.5 text-xs font-medium">{w.name}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="mb-2.5 text-sm font-semibold">Theme presets</h2>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {THEME_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        onUpdate({
                          theme: preset.theme,
                          accentId: preset.accentId,
                          wallpaperId: preset.wallpaperId,
                          customWallpaperUrl: null,
                        })
                      }
                      className="rounded-lg border border-slate-200 p-2.5 text-left text-xs hover:border-[var(--nexus-accent)] dark:border-white/12"
                    >
                      <div className="font-medium">{preset.name}</div>
                      <div className="mt-0.5 text-[11px] capitalize text-slate-500">
                        {preset.theme}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="mb-2.5 text-sm font-semibold">Accent color</h2>
                <div className="flex flex-wrap gap-2">
                  {ACCENT_PRESETS.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      aria-label={a.name}
                      onClick={() => onUpdate({ accentId: a.id })}
                      className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs ${
                        settings.accentId === a.id
                          ? 'border-[var(--nexus-accent)] nexus-accent-soft-bg font-medium'
                          : 'border-slate-200 dark:border-white/12'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full"
                        style={{ backgroundColor: a.hex }}
                      />
                      {a.name}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h2 className="mb-2.5 text-sm font-semibold">Desktop & taskbar</h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1 text-xs">
                    <span className="text-slate-500">Taskbar alignment</span>
                    <select
                      value={settings.taskbarAlign}
                      onChange={(e) => onUpdate({ taskbarAlign: e.target.value as 'center' | 'left' })}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-white/15 dark:bg-black/30"
                    >
                      <option value="center">Center</option>
                      <option value="left">Left</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-xs">
                    <span className="text-slate-500">Desktop icon size</span>
                    <select
                      value={settings.iconSize}
                      onChange={(e) => onUpdate({ iconSize: e.target.value as 'small' | 'medium' | 'large' })}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-white/15 dark:bg-black/30"
                    >
                      <option value="small">Small</option>
                      <option value="medium">Medium</option>
                      <option value="large">Large</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-xs">
                    <span className="text-slate-500">Desktop icon spacing</span>
                    <select
                      value={settings.iconSpacing}
                      onChange={(e) =>
                        onUpdate({ iconSpacing: e.target.value as 'compact' | 'comfortable' | 'spacious' })
                      }
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-white/15 dark:bg-black/30"
                    >
                      <option value="compact">Compact</option>
                      <option value="comfortable">Comfortable</option>
                      <option value="spacious">Spacious</option>
                    </select>
                  </label>
                </div>
                <div className="mt-3">
                  {renderToggleRow('Show search button on taskbar', 'Quick access to universal search.', settings.showSearchOnTaskbar, (v) =>
                    onUpdate({ showSearchOnTaskbar: v })
                  )}
                  {renderToggleRow('Show Task View button', 'Quick access to virtual desktops.', settings.showTaskViewOnTaskbar, (v) =>
                    onUpdate({ showTaskViewOnTaskbar: v })
                  )}
                  {renderToggleRow('Show desktop icon labels', 'Hide labels for a minimal wallpaper view.', settings.showDesktopLabels, (v) =>
                    onUpdate({ showDesktopLabels: v })
                  )}
                </div>
              </div>
            </div>
          )}

          {section === 'apps' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10">
                <div className="text-sm font-semibold">Default Android Home Launcher</div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {caps?.isDefaultLauncher
                    ? 'NEXUS OS is set as the default Home app.'
                    : 'When installed as an APK on your Galaxy Tab A7 Lite, tap below to choose NEXUS OS in Android Default Apps.'}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      requestDefaultHomeLauncher().then((msg) => onNotify('Default Launcher', msg))
                    }
                    className="nexus-accent-bg rounded-lg px-4 py-2 text-xs font-medium text-white"
                  >
                    Set as default home app
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenApp('appmanager')}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium dark:border-white/15"
                  >
                    Open Application Manager
                  </button>
                </div>
              </div>
              {renderSpecCard('Installed Apps Summary', [
                ['Built-in NEXUS system apps', String(APP_LIST.length)],
                ['Pinned taskbar apps', String(settings.pinnedTaskbarApps.length)],
                ['Hidden desktop apps', String(settings.hiddenAppIds.length)],
              ])}
            </div>
          )}

          {section === 'accounts' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-4">
                <img
                  src={settings.profile.avatarUrl}
                  alt={settings.profile.name}
                  referrerPolicy="no-referrer"
                  className="h-16 w-16 rounded-full object-cover"
                />
                <div>
                  <div className="text-base font-semibold">{settings.profile.name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">{settings.profile.role}</div>
                  <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-medium hover:bg-slate-100 dark:border-white/15 dark:hover:bg-white/10">
                    <Upload size={12} /> Change photo
                    <input type="file" accept="image/*" onChange={handleUploadAvatar} className="hidden" />
                  </label>
                </div>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="text-slate-500">Display name</span>
                <input
                  type="text"
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-white/15 dark:bg-black/30"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="text-slate-500">Local identifier / email</span>
                <input
                  type="email"
                  value={profileEmail}
                  onChange={(e) => setProfileEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-white/15 dark:bg-black/30"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  onUpdate({
                    profile: { ...settings.profile, name: profileName.trim() || 'User', email: profileEmail.trim() },
                  });
                  onNotify('Profile saved', 'Updated local NEXUS OS profile.');
                }}
                className="nexus-accent-bg rounded-lg px-4 py-2 text-xs font-medium text-white"
              >
                Save local profile
              </button>
            </div>
          )}

          {section === 'time' && (
            <div className="space-y-4">
              {renderSpecCard('Current Date & Time', [
                [
                  'Clock',
                  nowClock.toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    hour12: !settings.clock24h,
                  }),
                ],
                ['Date', nowClock.toLocaleDateString([], { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })],
                ['Time zone', hw?.timezone ?? 'Local'],
                ['System language', hw?.language ?? 'en-US'],
              ])}
              {renderToggleRow(
                'Use 24-hour clock format',
                'Switch the taskbar clock between 12-hour (AM/PM) and 24-hour time.',
                Boolean(settings.clock24h),
                (v) => onUpdate({ clock24h: v })
              )}
              <button
                type="button"
                onClick={() => onOpenApp('calendar')}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium dark:border-white/15"
              >
                Open Calendar
              </button>
            </div>
          )}

          {section === 'network' && (
            <div className="space-y-4">
              {renderSpecCard('Network Adapter Status', [
                ['Online status', hw?.online ? 'Connected' : 'Offline'],
                ['Link type', hw?.networkType ?? 'Detecting...'],
                ['Estimated downlink', hw?.networkDownlink ?? 'Unavailable'],
                ['Round-trip latency', hw?.networkRtt ?? 'Unavailable'],
              ])}
              {renderToggleRow('Wi-Fi', 'Toggle wireless launcher state.', settings.wifiEnabled, (v) =>
                onUpdate({ wifiEnabled: v })
              )}
              {renderToggleRow('Airplane mode', 'Disables wireless quick toggles.', settings.airplaneMode, (v) =>
                onUpdate({ airplaneMode: v, wifiEnabled: !v })
              )}
              <button
                type="button"
                onClick={() => openAndroidSystemSettings('android.settings.WIFI_SETTINGS').then((m) => onNotify('Wi-Fi', m))}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium dark:border-white/15"
              >
                Open Android Wi-Fi Settings
              </button>
            </div>
          )}

          {section === 'bluetooth' && (
            <div className="space-y-3">
              {renderToggleRow('Bluetooth', 'Manage wireless headphones, mice, and keyboards.', settings.bluetoothEnabled, (v) =>
                onUpdate({ bluetoothEnabled: v })
              )}
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                External Bluetooth keyboards and mice work directly inside NEXUS OS (Alt+Tab window switching, right-click menus, drag-to-snap, and Escape to close overlays).
              </p>
              <button
                type="button"
                onClick={() => openAndroidSystemSettings('android.settings.BLUETOOTH_SETTINGS').then((m) => onNotify('Bluetooth', m))}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium dark:border-white/15"
              >
                Open Android Bluetooth Settings
              </button>
            </div>
          )}

          {section === 'sound' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span>Master volume</span>
                  <span className="font-medium tabular-nums">{settings.muted ? 0 : settings.volume}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={settings.muted ? 0 : settings.volume}
                  onChange={(e) => onUpdate({ volume: Number(e.target.value), muted: false })}
                  className="nexus-slider w-full"
                />
              </div>
              {renderToggleRow('Mute output', 'Silences built-in Media Player, alarms, and notification chimes.', settings.muted, (v) =>
                onUpdate({ muted: v })
              )}
              <button
                type="button"
                onClick={() => playChime('notify', settings.muted ? 0 : settings.volume / 100)}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium dark:border-white/15"
              >
                Test sound chime
              </button>
            </div>
          )}

          {section === 'display' && (
            <div className="space-y-4">
              {renderSpecCard('Display Adapter', [
                ['Resolution & DPR', hw?.screenInfo ?? 'Detecting...'],
                ['Color depth', hw?.colorDepth ?? 'Detecting...'],
                ['Dynamic range', hw?.hdrSupport ?? 'Detecting...'],
                ['Active GPU', hw?.gpuRenderer ?? 'Detecting...'],
              ])}
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span>Brightness</span>
                  <span className="font-medium tabular-nums">{settings.brightness}%</span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={100}
                  value={settings.brightness}
                  onChange={(e) => onUpdate({ brightness: Number(e.target.value) })}
                  className="nexus-slider w-full"
                />
              </div>
              {renderToggleRow('Night Light', 'Applies a soft warm amber tint to reduce eye strain.', settings.nightLight, (v) =>
                onUpdate({ nightLight: v })
              )}
              {renderToggleRow('Lock screen orientation', 'Signals portrait/landscape lock preference to Android shell.', settings.rotationLocked, (v) =>
                onUpdate({ rotationLocked: v })
              )}
            </div>
          )}

          {section === 'storage' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 p-4 dark:border-white/10">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-semibold">Workspace Virtual Storage</span>
                  <span className="font-mono text-xs tabular-nums text-slate-500">
                    {formatBytes(usedStorage)} / 64 GB profile
                  </span>
                </div>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                  <div
                    className="nexus-accent-bg h-full"
                    style={{ width: `${Math.max(2, Math.min(100, (usedStorage / (50 * 1024 * 1024)) * 100))}%` }}
                  />
                </div>
                <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
                  <span>Recycle Bin items: {trashCount}</span>
                  <button
                    type="button"
                    disabled={trashCount === 0}
                    onClick={onEmptyTrash}
                    className="rounded-md border border-slate-300 px-3 py-1 font-medium text-slate-700 disabled:opacity-40 dark:border-white/15 dark:text-slate-200"
                  >
                    Empty Recycle Bin
                  </button>
                </div>
              </div>
              {renderSpecCard('Live Browser Storage Quota', [
                ['Quota estimate', hw?.storageQuota ?? 'Detecting...'],
              ])}
              <button
                type="button"
                onClick={() => onOpenApp('explorer')}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium dark:border-white/15"
              >
                Open File Explorer
              </button>
            </div>
          )}

          {section === 'accessibility' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-xs">
                  <span>Interface text scale</span>
                  <span className="font-medium tabular-nums">{Math.round(settings.fontScale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.9}
                  max={1.15}
                  step={0.05}
                  value={settings.fontScale}
                  onChange={(e) => onUpdate({ fontScale: Number(e.target.value) })}
                  className="nexus-slider w-full"
                />
              </div>
              {renderToggleRow('Enable UI animations', 'Turn off for instant transitions and lower GPU usage.', settings.animationsEnabled, (v) =>
                onUpdate({ animationsEnabled: v })
              )}
              {renderToggleRow('Night Light warm tint', 'Softens harsh blue light in dark rooms.', settings.nightLight, (v) =>
                onUpdate({ nightLight: v })
              )}
            </div>
          )}

          {section === 'privacy' && (
            <div className="space-y-4">
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                NEXUS OS stores all desktop layouts, custom wallpapers, notes, settings, and local files directly on your device with no root access or tracking telemetry.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => openNotificationAccessSettings().then((m) => onNotify('Notification Access', m))}
                  className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium dark:border-white/15"
                >
                  Manage Notification Access
                </button>
                <button
                  type="button"
                  onClick={() => {
                    clearAllPersisted();
                    window.location.reload();
                  }}
                  className="rounded-lg border border-rose-500/50 px-4 py-2 text-xs font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                >
                  Reset all local launcher data
                </button>
              </div>
            </div>
          )}

          {section === 'updates' && (
            <div className="space-y-4">
              {renderSpecCard('Cloud APK Build (No Computer Required)', [
                ['Workflow file', '.github/workflows/build-apk.yml'],
                ['Output APK artifact', 'NEXUS-OS-SM-T225-debug-apk'],
                ['Bridge status', caps?.runtimeLabel ?? 'Checking...'],
              ])}
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Push this project to GitHub, open the <strong>Actions</strong> tab on your phone or tablet browser, run <strong>Build NEXUS OS Android APK</strong>, and download the finished <span className="font-mono">app-debug.apk</span> directly.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="nexus-accent-bg inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium text-white"
                >
                  <Download size={13} /> Export settings backup
                </button>
                <button
                  type="button"
                  onClick={() => onOpenApp('downloads')}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium dark:border-white/15"
                >
                  Open Download Manager
                </button>
              </div>
            </div>
          )}

          {section === 'gaming' && (() => {
            const gaming: GamingSettings = {
              gameMode: DEFAULT_SETTINGS.gaming?.gameMode ?? false,
              fpsOverlay: DEFAULT_SETTINGS.gaming?.fpsOverlay ?? false,
              doNotDisturb: DEFAULT_SETTINGS.gaming?.doNotDisturb ?? false,
              autoBoostOnLaunch: DEFAULT_SETTINGS.gaming?.autoBoostOnLaunch ?? true,
              fastTouchResponse: DEFAULT_SETTINGS.gaming?.fastTouchResponse ?? true,
              graphicsQuality: DEFAULT_SETTINGS.gaming?.graphicsQuality ?? 'medium',
              targetFps: DEFAULT_SETTINGS.gaming?.targetFps ?? 60,
              ...settings.gaming,
            };
            const updateGaming = (patch: Partial<GamingSettings>, extra?: Partial<OSSettings>) => {
              onUpdate({
                ...extra,
                gaming: { ...gaming, ...patch },
              });
            };
            const gameApps = androidApps.filter((a) =>
              /game|entertainment|play/i.test(a.category)
            );
            const quickLaunchApps = gameApps.length > 0 ? gameApps : androidApps.slice(0, 6);

            return (
              <div className="space-y-5">
                {/* Gaming Readiness Summary Card */}
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                        <Gamepad2 size={16} className="nexus-accent-text" />
                        <span>{gaming.gameMode ? 'Game Mode Active' : 'Gaming Readiness'}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        Tuned for Samsung Galaxy Tab A7 Lite (SM-T225 · 3 GB RAM · PowerVR GE8320)
                      </p>
                    </div>
                    {onRecoverMemory && (
                      <button
                        type="button"
                        onClick={() => {
                          onRecoverMemory();
                          onNotify('RAM Boost', 'Minimized background windows and freed visual layers.');
                        }}
                        className="nexus-accent-bg inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium text-white"
                      >
                        <Zap size={13} /> Boost RAM now
                      </button>
                    )}
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2.5 border-t border-slate-200/80 pt-3 text-xs sm:grid-cols-4 dark:border-white/10">
                    <div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">GPU Renderer</div>
                      <div className="truncate font-mono text-[11px] font-medium">
                        {hw?.gpuRenderer ?? 'Detecting...'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">Battery</div>
                      <div className="font-mono text-[11px] font-medium tabular-nums">
                        {battery.level}% {battery.charging ? '(Charging)' : ''}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">Target Cap</div>
                      <div className="font-mono text-[11px] font-medium tabular-nums">
                        {gaming.targetFps} FPS · {gaming.graphicsQuality.toUpperCase()}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">Shell RAM Est.</div>
                      <div className="font-mono text-[11px] font-medium tabular-nums">
                        ~{shellRamMb} MB
                      </div>
                    </div>
                  </div>
                </div>

                {/* Graphics Quality & Target FPS */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 p-3.5 dark:border-white/10">
                    <div className="mb-2 text-xs font-semibold">Graphics & Effects Quality</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {([
                        { id: 'low', label: 'Low', hint: '3GB Saver' },
                        { id: 'medium', label: 'Medium', hint: 'Balanced' },
                        { id: 'high', label: 'High', hint: 'Full Glass' },
                      ] as const).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            updateGaming(
                              { graphicsQuality: opt.id },
                              {
                                performanceMode: opt.id === 'low',
                                animationsEnabled: opt.id !== 'low',
                              }
                            )
                          }
                          className={`rounded-lg border px-2 py-2 text-center transition-colors ${
                            gaming.graphicsQuality === opt.id
                              ? 'nexus-accent-bg border-transparent text-white'
                              : 'border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/8'
                          }`}
                        >
                          <div className="text-xs font-medium">{opt.label}</div>
                          <div className={`text-[10px] ${gaming.graphicsQuality === opt.id ? 'text-white/80' : 'text-slate-500'}`}>
                            {opt.hint}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 p-3.5 dark:border-white/10">
                    <div className="mb-2 text-xs font-semibold">Target Frame Rate Preference</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {([
                        { val: 30 as const, label: '30 FPS', hint: 'Battery & Cool' },
                        { val: 60 as const, label: '60 FPS', hint: 'Smooth Motion' },
                      ]).map((opt) => (
                        <button
                          key={opt.val}
                          type="button"
                          onClick={() => updateGaming({ targetFps: opt.val })}
                          className={`rounded-lg border px-3 py-2 text-center transition-colors ${
                            gaming.targetFps === opt.val
                              ? 'nexus-accent-bg border-transparent text-white'
                              : 'border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/8'
                          }`}
                        >
                          <div className="text-xs font-medium">{opt.label}</div>
                          <div className={`text-[10px] ${gaming.targetFps === opt.val ? 'text-white/80' : 'text-slate-500'}`}>
                            {opt.hint}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Windows 11 Gaming Toggles */}
                <div>
                  {renderToggleRow(
                    'Game Mode',
                    'Reduces background animations and optimizes the launcher for steady frame pacing.',
                    gaming.gameMode,
                    (v) =>
                      updateGaming(
                        { gameMode: v },
                        { performanceMode: v || gaming.graphicsQuality === 'low', animationsEnabled: !v }
                      )
                  )}
                  {renderToggleRow(
                    'Live FPS & Performance Overlay',
                    'Shows a compact floating readout with live FPS, frame time (ms), RAM/heap, and battery %.',
                    gaming.fpsOverlay,
                    (v) => updateGaming({ fpsOverlay: v })
                  )}
                  {renderToggleRow(
                    'Do Not Disturb while gaming',
                    'Hides popup notification banners and chimes while saving them quietly in Notification Center.',
                    gaming.doNotDisturb,
                    (v) => updateGaming({ doNotDisturb: v })
                  )}
                  {renderToggleRow(
                    'Auto-Boost RAM on Game Center launch',
                    'Automatically minimizes other open windows when opening Game Center.',
                    gaming.autoBoostOnLaunch,
                    (v) => updateGaming({ autoBoostOnLaunch: v })
                  )}
                  {renderToggleRow(
                    'Fast Touch Response',
                    'Enables low-latency touch handling across buttons and controls (removes tap delay).',
                    gaming.fastTouchResponse,
                    (v) => updateGaming({ fastTouchResponse: v })
                  )}
                </div>

                {/* Game Bar & Shortcuts */}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenApp('gamecenter')}
                    className="nexus-accent-bg inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium text-white"
                  >
                    <Gamepad2 size={13} /> Open Game Center
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenApp('snipping')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium hover:bg-slate-100 dark:border-white/15 dark:bg-[#2b2b2b] dark:hover:bg-[#323232]"
                  >
                    <Camera size={13} /> Game Capture (Snipping)
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenApp('taskmanager')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium hover:bg-slate-100 dark:border-white/15 dark:bg-[#2b2b2b] dark:hover:bg-[#323232]"
                  >
                    <Activity size={13} /> Live Performance Graphs
                  </button>
                </div>

                {/* Quick Launch Installed Android Games / Apps */}
                {quickLaunchApps.length > 0 && (
                  <div className="rounded-lg border border-black/[0.06] bg-white p-4 dark:border-white/[0.07] dark:bg-[#2b2b2b]">
                    <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      {gameApps.length > 0 ? 'Android Games Quick Launch' : 'Android Apps Quick Launch'}
                    </h2>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {quickLaunchApps.map((app) => (
                        <div
                          key={app.packageName}
                          className="flex items-center gap-2 rounded-lg border border-slate-200/80 p-2 dark:border-white/10"
                        >
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await launchAndroidApp(app, 'freeform');
                              onNotify(app.label, res.message);
                            }}
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left hover:opacity-85"
                          >
                            <span
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white"
                              style={{ backgroundColor: app.iconBg }}
                            >
                              {app.initials}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-medium">{app.label}</div>
                              <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                                {app.category}
                              </div>
                            </div>
                            <Play size={13} className="shrink-0 text-slate-400" />
                          </button>
                          {onAddAndroidShortcut && (
                            <button
                              type="button"
                              title={`Add ${app.label} to Home`}
                              aria-label={`Add ${app.label} to Home`}
                              onClick={() => onAddAndroidShortcut(app)}
                              className="shrink-0 rounded-md border border-slate-300 p-1.5 hover:bg-slate-100 dark:border-white/15 dark:hover:bg-white/10"
                            >
                              <Plus size={12} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {section === 'about' && (
            <div className="space-y-4">
              {renderSpecCard('Device specifications', [
                ['Device name', 'NEXUS-SM-T225'],
                ['Target tablet', 'Samsung Galaxy Tab A7 Lite (SM-T225)'],
                ['Processor (Live)', hw?.cpuCores ?? 'Detecting...'],
                ['Graphics GPU (Live)', hw?.gpuRenderer ?? 'Detecting...'],
                ['Reported RAM', hw?.deviceMemoryGb ?? 'Detecting...'],
                ['Storage profile', '64 GB internal · microSD via SAF'],
              ])}

              {renderSpecCard('NEXUS OS specifications', [
                ['Edition', 'NEXUS OS Desktop Launcher (Windows 11-inspired)'],
                ['Runtime', caps?.runtimeLabel ?? 'Checking...'],
                ['Platform', hw?.platform ?? 'Web / Android'],
                ['Freeform status', caps?.supportsFreeform ? 'Supported' : 'Split-screen / APK bridge'],
                ['Root access', 'Not required'],
              ])}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopySpecs}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium hover:bg-slate-100 dark:border-white/15 dark:hover:bg-white/10"
                >
                  {copiedSpecs ? <Check size={13} className="text-emerald-500" /> : <Copy size={13} />}
                  {copiedSpecs ? 'Copied!' : 'Copy device specs'}
                </button>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {caps?.freeformNote}
                </span>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
