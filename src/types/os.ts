export type AppId =
  | 'settings'
  | 'explorer'
  | 'calculator'
  | 'notepad'
  | 'photos'
  | 'media'
  | 'browser'
  | 'terminal'
  | 'taskmanager'
  | 'calendar'
  | 'clock'
  | 'weather'
  | 'downloads'
  | 'appmanager'
  | 'recyclebin'
  | 'gamecenter'
  | 'sysinfo'
  | 'controlpanel'
  | 'snipping'
  | 'texteditor';

export type AppCategory =
  | 'System'
  | 'Productivity'
  | 'Media'
  | 'Internet'
  | 'Utilities'
  | 'Entertainment';

export interface AppDefinition {
  id: AppId;
  title: string;
  shortTitle: string;
  description: string;
  category: AppCategory;
  defaultWidth: number;
  defaultHeight: number;
  minWidth: number;
  minHeight: number;
  estimatedRamMb: number;
  accent: string;
  singleton?: boolean;
  keywords: string[];
}

export type SnapZone =
  | 'left'
  | 'right'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'maximize';

export interface WindowRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface WindowState {
  instanceId: string;
  appId: AppId;
  title: string;
  desktopId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  prevRect?: WindowRect;
  isMinimized: boolean;
  isMaximized: boolean;
  snapZone?: SnapZone;
  zIndex: number;
  launchParam?: string;
}

export interface VirtualDesktop {
  id: string;
  name: string;
}

export interface DesktopItem {
  id: string;
  type: 'app' | 'folder' | 'file' | 'android';
  label: string;
  appId?: AppId;
  targetPath?: string;
  packageName?: string;
  col: number;
  row: number;
}

export type FileNodeType = 'folder' | 'file';

export interface FileNode {
  id: string;
  name: string;
  type: FileNodeType;
  parentId: string | null;
  mimeType: string;
  size: number;
  content?: string; // text or dataURL for images/audio/zip base64
  createdAt: number;
  updatedAt: number;
  trashed?: boolean;
  originalParentId?: string | null;
  storageVolume?: 'internal' | 'sdcard';
  isSystem?: boolean;
}

export interface OSNotification {
  id: string;
  title: string;
  body: string;
  appId?: AppId;
  timestamp: number;
  source: 'system' | 'android' | 'app';
  dismissed?: boolean;
  read?: boolean;
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  notes?: string;
  color: string;
}

export interface DownloadItem {
  id: string;
  name: string;
  category: string;
  sizeBytes: number;
  progress: number; // 0..100
  status: 'completed' | 'downloading' | 'paused' | 'failed';
  savedPath?: string;
  createdAt: number;
  contentGenerator?: 'manifest' | 'kotlin-plugin' | 'notification-svc' | 'build-guide' | 'config-backup';
}

export interface LocalProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarUrl: string;
  pin?: string;
}

export interface AndroidAppEntry {
  packageName: string;
  label: string;
  category: string;
  version: string;
  supportsFreeform: boolean;
  supportsMultiWindow: boolean;
  iconBg: string;
  initials: string;
  iconBase64?: string;
  installed: boolean;
  hidden?: boolean;
  pinned?: boolean;
}

export interface SafEntry {
  uri: string;
  name: string;
  isDirectory: boolean;
  size: number;
  mimeType: string;
  lastModified: number;
}

export type ThemeMode = 'dark' | 'light';
export type IconSize = 'small' | 'medium' | 'large';
export type TaskbarAlign = 'center' | 'left';
export type IconSpacing = 'compact' | 'comfortable' | 'spacious';

export interface OSSettings {
  theme: ThemeMode;
  accentId: string;
  wallpaperId: string;
  customWallpaperUrl: string | null;
  wallpaperFit?: 'cover' | 'contain' | 'fill';
  clock24h?: boolean;
  iconSize: IconSize;
  iconSpacing: IconSpacing;
  taskbarAlign: TaskbarAlign;
  showSearchOnTaskbar: boolean;
  showTaskViewOnTaskbar: boolean;
  showDesktopLabels: boolean;
  taskbarAutoHide: boolean;
  fontScale: number; // 0.9 - 1.15
  animationsEnabled: boolean;
  performanceMode: boolean; // 3GB RAM saver
  nightLight: boolean;
  wifiEnabled: boolean;
  bluetoothEnabled: boolean;
  airplaneMode: boolean;
  rotationLocked: boolean;
  batterySaver: boolean;
  brightness: number; // 25..100
  volume: number; // 0..100
  muted: boolean;
  activeSettingsSection: string;
  profile: LocalProfile;
  pinnedTaskbarApps: AppId[];
  pinnedStartApps: AppId[];
  hiddenAppIds: AppId[];
  defaultLauncherConfigured: boolean;
  gaming?: GamingSettings;
}

export interface GamingSettings {
  gameMode: boolean;
  fpsOverlay: boolean;
  doNotDisturb: boolean;
  autoBoostOnLaunch: boolean;
  fastTouchResponse: boolean;
  graphicsQuality: 'low' | 'medium' | 'high';
  targetFps: 30 | 60;
}

export interface NativeLiveMetrics {
  totalRamMb: number;
  availRamMb: number;
  usedRamMb: number;
  ramPercent: number;
  storageTotalGb: number;
  storageUsedGb: number;
  storageFreeGb: number;
  batteryTempC: number | null;
  batteryVoltageMv: number | null;
  thermalStatus: string;
}

export interface ContextMenuState {
  x: number;
  y: number;
  targetType: 'desktop' | 'icon' | 'taskbar';
  targetId?: string;
}

export interface SavedWindowPosition {
  x: number;
  y: number;
  width: number;
  height: number;
  snapZone?: SnapZone;
}

export interface BatteryStatusInfo {
  supported: boolean;
  level: number; // 0..100
  charging: boolean;
  chargingTime?: number;
  dischargingTime?: number;
}
