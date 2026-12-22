import type { AndroidAppEntry, NativeLiveMetrics, OSNotification, SafEntry, SnapZone } from '../types/os';

interface NativeListenerHandle {
  remove?: () => Promise<void> | void;
}

interface NativeNexusPlugin {
  getInstalledApps?: () => Promise<{ apps: Array<Partial<AndroidAppEntry> & { packageName: string; label: string; iconBase64?: string }> }>;
  launchApp?: (opts: {
    packageName: string;
    mode: 'fullscreen' | 'freeform' | 'split';
    bounds?: { left: number; top: number; right: number; bottom: number };
  }) => Promise<{ launched: boolean; modeUsed: string; message?: string }>;
  getCapabilities?: () => Promise<{
    isNativeAndroid: boolean;
    sdkInt: number;
    model: string;
    supportsFreeform: boolean;
    supportsMultiWindow: boolean;
    isDefaultLauncher: boolean;
    totalRamMb: number;
  }>;
  getLiveSystemMetrics?: () => Promise<NativeLiveMetrics>;
  openDefaultLauncherSettings?: () => Promise<void>;
  openSystemSettings?: (opts: { action: string }) => Promise<void>;
  openExternalUrl?: (opts: { url: string }) => Promise<{ opened: boolean }>;
  openNotificationAccessSettings?: () => Promise<void>;
  dismissNotification?: (opts: { id: string }) => Promise<{ dismissed: boolean }>;
  requestSafDirectory?: () => Promise<{ granted: boolean; uri?: string; name?: string }>;
  getSavedSafUri?: () => Promise<{ uri?: string | null; name?: string | null }>;
  listSafEntries?: (opts: { treeUri: string }) => Promise<{ entries: SafEntry[] }>;
  readSafFile?: (opts: { fileUri: string }) => Promise<{ content: string; name: string; mimeType: string }>;
  createSafFolder?: (opts: { parentUri: string; name: string }) => Promise<{ entry: SafEntry }>;
  createSafTextFile?: (opts: { parentUri: string; name: string; content: string }) => Promise<{ entry: SafEntry }>;
  setBrightness?: (opts: { level: number }) => Promise<{ applied: string }>;
  setVolume?: (opts: { level: number }) => Promise<{ applied: boolean }>;
  addListener?: (
    eventName: 'notificationPosted' | 'notificationRemoved',
    listenerFunc: (data: Record<string, unknown>) => void
  ) => Promise<NativeListenerHandle> | NativeListenerHandle;
}

declare global {
  interface Window {
    Capacitor?: {
      isNativePlatform?: () => boolean;
      Plugins?: {
        NexusLauncher?: NativeNexusPlugin;
      };
    };
  }
}

export interface BridgeCapabilities {
  isNativeAndroid: boolean;
  runtimeLabel: string;
  sdkInt: number | null;
  model: string;
  supportsFreeform: boolean;
  supportsMultiWindow: boolean;
  isDefaultLauncher: boolean;
  freeformNote: string;
}

const APP_COLORS = ['#1a73e8', '#0f766e', '#7c3aed', '#d97706', '#dc2626', '#2563eb', '#059669', '#475569'];

function colorFromPackage(pkg: string): string {
  let hash = 0;
  for (let i = 0; i < pkg.length; i++) {
    hash = (hash * 31 + pkg.charCodeAt(i)) | 0;
  }
  return APP_COLORS[Math.abs(hash) % APP_COLORS.length];
}

function getPlugin(): NativeNexusPlugin | null {
  return window.Capacitor?.Plugins?.NexusLauncher ?? null;
}

export function isNativeAndroidRuntime(): boolean {
  return Boolean(window.Capacitor?.isNativePlatform?.() && getPlugin());
}

export async function getAndroidCapabilities(): Promise<BridgeCapabilities> {
  const plugin = getPlugin();
  if (plugin?.getCapabilities) {
    try {
      const caps = await plugin.getCapabilities();
      return {
        isNativeAndroid: true,
        runtimeLabel: `Android Native (API ${caps.sdkInt})`,
        sdkInt: caps.sdkInt,
        model: caps.model,
        supportsFreeform: caps.supportsFreeform,
        supportsMultiWindow: caps.supportsMultiWindow,
        isDefaultLauncher: caps.isDefaultLauncher,
        freeformNote: caps.supportsFreeform
          ? 'Freeform windowing is enabled on this device.'
          : 'Freeform flags not active. Split-screen and standard launch intents are used as fallback.',
      };
    } catch {
      // fall through to web capability report
    }
  }

  return {
    isNativeAndroid: false,
    runtimeLabel: 'Web Desktop Preview (Capacitor Bridge Ready)',
    sdkInt: null,
    model: 'Browser Runtime · SM-T225 Target Profile',
    supportsFreeform: false,
    supportsMultiWindow: true,
    isDefaultLauncher: false,
    freeformNote:
      'Running in a browser. When packaged with the included Capacitor + Kotlin plugin (/android-native/), NEXUS OS queries PackageManager, SAF, NotificationListenerService, and official Android freeform/split-screen ActivityOptions without root access.',
  };
}

export async function fetchLiveAndroidMetrics(): Promise<NativeLiveMetrics | null> {
  const plugin = getPlugin();
  if (!plugin?.getLiveSystemMetrics) return null;
  try {
    return await plugin.getLiveSystemMetrics();
  } catch {
    return null;
  }
}

export async function fetchInstalledAndroidApps(): Promise<AndroidAppEntry[] | null> {
  const plugin = getPlugin();
  if (!plugin?.getInstalledApps) return null;
  try {
    const res = await plugin.getInstalledApps();
    if (!Array.isArray(res.apps)) return null;
    return res.apps.map((a) => {
      const initials = (a.label || a.packageName)
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w.charAt(0).toUpperCase())
        .join('')
        .slice(0, 2);
      return {
        packageName: a.packageName,
        label: a.label,
        category: a.category ?? 'Android',
        version: a.version ?? 'installed',
        supportsFreeform: Boolean(a.supportsFreeform),
        supportsMultiWindow: a.supportsMultiWindow ?? true,
        iconBg: a.iconBg ?? colorFromPackage(a.packageName),
        initials: a.initials ?? (initials || 'AP'),
        iconBase64: a.iconBase64,
        installed: true,
      };
    });
  } catch {
    return null;
  }
}

export async function launchAndroidApp(
  app: AndroidAppEntry,
  mode: 'fullscreen' | 'freeform' | 'split' = 'freeform',
  snapZone?: SnapZone
): Promise<{ ok: boolean; modeUsed: string; message: string }> {
  const plugin = getPlugin();
  if (plugin?.launchApp) {
    try {
      const w = window.innerWidth;
      const h = window.innerHeight - 48;
      let bounds = { left: 80, top: 60, right: Math.max(480, w - 80), bottom: Math.max(360, h - 40) };
      if (snapZone === 'left') bounds = { left: 0, top: 0, right: Math.floor(w / 2), bottom: h };
      if (snapZone === 'right') bounds = { left: Math.floor(w / 2), top: 0, right: w, bottom: h };
      const res = await plugin.launchApp({ packageName: app.packageName, mode, bounds });
      return {
        ok: res.launched,
        modeUsed: res.modeUsed,
        message: res.message ?? `Launched ${app.label} via Android ${res.modeUsed} intent.`,
      };
    } catch (err) {
      return {
        ok: false,
        modeUsed: 'error',
        message: err instanceof Error ? err.message : 'Unable to launch package.',
      };
    }
  }

  const effectiveMode =
    mode === 'freeform' && !app.supportsFreeform
      ? app.supportsMultiWindow
        ? 'split-screen fallback'
        : 'fullscreen only'
      : mode;

  return {
    ok: true,
    modeUsed: effectiveMode,
    message:
      `${app.label} (${app.packageName}) requires the Android APK runtime to open as a native activity. ` +
      `Requested mode: ${mode} → Android SM-T225 strategy: ${effectiveMode}.`,
  };
}

export function subscribeAndroidNotifications(
  onPosted: (notif: OSNotification) => void,
  onRemoved: (id: string) => void
): () => void {
  const plugin = getPlugin();
  if (!plugin || typeof plugin.addListener !== 'function') return () => {};

  const handles: NativeListenerHandle[] = [];
  let disposed = false;

  const safeRemove = (handle?: NativeListenerHandle | null) => {
    if (!handle || typeof handle.remove !== 'function') return;
    try {
      Promise.resolve(handle.remove()).catch(() => {});
    } catch {
      // Ignore cleanup failures on detached WebView
    }
  };

  const register = (
    eventName: 'notificationPosted' | 'notificationRemoved',
    handler: (data: Record<string, unknown>) => void
  ) => {
    try {
      const maybePromise = plugin.addListener?.(eventName, (data) => {
        if (disposed) return;
        handler(data ?? {});
      });
      Promise.resolve(maybePromise)
        .then((h) => {
          if (!h) return;
          if (disposed) safeRemove(h);
          else handles.push(h);
        })
        .catch(() => {});
    } catch {
      // Never let a native bridge error unmount the React tree
    }
  };

  register('notificationPosted', (data) => {
    const id = String(data.id ?? `android-${Date.now()}`);
    const title = String(data.title ?? 'Android Notification');
    const body = String(data.body ?? '');
    const timestamp = Number(data.timestamp ?? Date.now());
    onPosted({
      id,
      title,
      body,
      timestamp,
      source: 'android',
    });
  });

  register('notificationRemoved', (data) => {
    const id = data.id ? String(data.id) : '';
    if (id) onRemoved(id);
  });

  return () => {
    disposed = true;
    handles.forEach((h) => safeRemove(h));
  };
}

export async function dismissAndroidNotification(id: string): Promise<void> {
  const plugin = getPlugin();
  if (plugin?.dismissNotification) {
    try {
      await plugin.dismissNotification({ id });
    } catch {
      // Ignore if permission not granted or notification already dismissed
    }
  }
}

export async function openNotificationAccessSettings(): Promise<string> {
  const plugin = getPlugin();
  if (plugin?.openNotificationAccessSettings) {
    try {
      await plugin.openNotificationAccessSettings();
      return 'Opened Android Notification Access settings.';
    } catch {
      return 'Unable to open Notification Access settings on this device.';
    }
  }
  return 'Enable Notification Access in Android Settings after installing the APK from /android-native/.';
}

export async function openAndroidSystemSettings(action: string): Promise<string> {
  const plugin = getPlugin();
  if (plugin?.openSystemSettings) {
    try {
      await plugin.openSystemSettings({ action });
      return `Opened Android settings intent: ${action}`;
    } catch {
      return `Unable to open Android settings intent: ${action}`;
    }
  }
  return `Native intent "${action}" is ready in /android-native/NexusLauncherPlugin.kt (requires APK runtime).`;
}

export async function openExternalUrl(url: string): Promise<boolean> {
  const plugin = getPlugin();
  if (plugin?.openExternalUrl) {
    try {
      const res = await plugin.openExternalUrl({ url });
      return Boolean(res.opened);
    } catch {
      return false;
    }
  }
  return false;
}

export async function requestDefaultHomeLauncher(): Promise<string> {
  const plugin = getPlugin();
  if (plugin?.openDefaultLauncherSettings) {
    try {
      await plugin.openDefaultLauncherSettings();
      return 'Opened Android Default Home App picker.';
    } catch {
      return 'Open Android Settings → Apps → Default apps → Home app to select NEXUS OS.';
    }
  }
  return 'Install the NEXUS OS APK (built from /android-native/) to register as your default Android Home launcher.';
}

export async function requestSafFolderAccess(): Promise<{
  granted: boolean;
  message: string;
  folderName?: string;
  uri?: string;
}> {
  const plugin = getPlugin();
  if (plugin?.requestSafDirectory) {
    try {
      const res = await plugin.requestSafDirectory();
      return {
        granted: res.granted,
        uri: res.uri,
        folderName: res.name,
        message: res.granted
          ? `Mounted SAF volume: ${res.name ?? 'External Storage'}`
          : 'Folder selection cancelled.',
      };
    } catch (err) {
      return {
        granted: false,
        message: err instanceof Error ? err.message : 'Unable to open Android folder picker.',
      };
    }
  }

  if (typeof window !== 'undefined' && 'showDirectoryPicker' in window) {
    try {
      const picker = (window as unknown as { showDirectoryPicker: () => Promise<{ name: string }> }).showDirectoryPicker;
      const handle = await picker();
      return {
        granted: true,
        folderName: handle.name,
        message: `Connected browser directory "${handle.name}". On Android APK, SAF mounts Internal Storage & SD Card directly.`,
      };
    } catch {
      return { granted: false, message: 'Directory access was cancelled or restricted.' };
    }
  }

  return {
    granted: false,
    message: 'Android Storage Access Framework (ACTION_OPEN_DOCUMENT_TREE) activates when running as an installed APK.',
  };
}

export async function getSavedSafUri(): Promise<{ uri: string; name: string } | null> {
  const plugin = getPlugin();
  if (!plugin?.getSavedSafUri) return null;
  try {
    const res = await plugin.getSavedSafUri();
    if (res.uri) return { uri: res.uri, name: res.name ?? 'SAF Storage' };
    return null;
  } catch {
    return null;
  }
}

export async function listSafEntries(treeUri: string): Promise<SafEntry[] | null> {
  const plugin = getPlugin();
  if (!plugin?.listSafEntries) return null;
  try {
    const res = await plugin.listSafEntries({ treeUri });
    return Array.isArray(res.entries) ? res.entries : [];
  } catch {
    return null;
  }
}

export async function readSafFile(fileUri: string): Promise<{ content: string; name: string; mimeType: string } | null> {
  const plugin = getPlugin();
  if (!plugin?.readSafFile) return null;
  try {
    return await plugin.readSafFile({ fileUri });
  } catch {
    return null;
  }
}

export async function createSafFolder(parentUri: string, name: string): Promise<SafEntry | null> {
  const plugin = getPlugin();
  if (!plugin?.createSafFolder) return null;
  try {
    const res = await plugin.createSafFolder({ parentUri, name });
    return res.entry;
  } catch {
    return null;
  }
}

export async function createSafTextFile(parentUri: string, name: string, content: string): Promise<SafEntry | null> {
  const plugin = getPlugin();
  if (!plugin?.createSafTextFile) return null;
  try {
    const res = await plugin.createSafTextFile({ parentUri, name, content });
    return res.entry;
  } catch {
    return null;
  }
}

export async function setSystemBrightness(level: number): Promise<void> {
  const plugin = getPlugin();
  if (!plugin?.setBrightness) return;
  try {
    await plugin.setBrightness({ level: Math.max(5, Math.min(100, Math.round(level))) });
  } catch {
    // Ignore on restricted firmware; CSS overlay still dims launcher UI
  }
}

export async function setSystemVolume(level: number): Promise<void> {
  const plugin = getPlugin();
  if (!plugin?.setVolume) return;
  try {
    await plugin.setVolume({ level: Math.max(0, Math.min(100, Math.round(level))) });
  } catch {
    // Ignore on restricted runtime
  }
}
