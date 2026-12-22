/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ACCENT_PRESETS,
  APPS,
  DEFAULT_DESKTOP_ITEMS,
  DEFAULT_SETTINGS,
  INITIAL_ANDROID_CATALOG,
  INITIAL_FILES,
  WALLPAPERS,
} from './constants/apps';
import type {
  AndroidAppEntry,
  AppId,
  BatteryStatusInfo,
  CalendarEvent,
  ContextMenuState,
  DesktopItem,
  DownloadItem,
  FileNode,
  OSNotification,
  OSSettings,
  SavedWindowPosition,
  SnapZone,
  VirtualDesktop,
  WindowRect,
  WindowState,
} from './types/os';
import {
  dismissAndroidNotification,
  fetchInstalledAndroidApps,
  launchAndroidApp,
  setSystemBrightness,
  setSystemVolume,
  subscribeAndroidNotifications,
} from './utils/androidBridge';
import { playChime } from './utils/audioSynth';
import {
  clampDesktopItems,
  findFreeDesktopSlot,
  getDesktopGridMetrics,
  normalizeDesktopItems,
} from './utils/desktop';
import { createNode, emptyTrash } from './utils/filesystem';
import { clampWindowRect, computeInitialWindowRect, getSnapRect } from './utils/snap';
import { loadPersisted, savePersisted } from './utils/storage';

import { AltTabSwitcher } from './components/AltTabSwitcher';
import { AppIcon, ShortcutArrowBadge } from './components/AppIcon';
import { ContextMenu } from './components/ContextMenu';
import { FpsOverlay } from './components/FpsOverlay';
import { LockScreen } from './components/LockScreen';
import { NotificationCenter } from './components/NotificationCenter';
import { QuickSettings } from './components/QuickSettings';
import { SearchOverlay } from './components/SearchOverlay';
import { StartMenu } from './components/StartMenu';
import { Taskbar } from './components/Taskbar';
import { TaskView } from './components/TaskView';
import { WindowFrame } from './components/WindowFrame';

import { AppManagerApp } from './components/apps/AppManagerApp';
import { BrowserApp } from './components/apps/BrowserApp';
import { CalculatorApp } from './components/apps/CalculatorApp';
import { CalendarApp } from './components/apps/CalendarApp';
import { ClockApp } from './components/apps/ClockApp';
import { ControlPanelApp } from './components/apps/ControlPanelApp';
import { DownloadManagerApp } from './components/apps/DownloadManagerApp';
import { FileExplorerApp } from './components/apps/FileExplorerApp';
import { GameCenterApp } from './components/apps/GameCenterApp';
import { MediaPlayerApp } from './components/apps/MediaPlayerApp';
import { NotepadApp } from './components/apps/NotepadApp';
import { PhotosApp } from './components/apps/PhotosApp';
import { RecycleBinApp } from './components/apps/RecycleBinApp';
import { SettingsApp } from './components/apps/SettingsApp';
import { SnippingToolApp } from './components/apps/SnippingToolApp';
import { SystemInfoApp } from './components/apps/SystemInfoApp';
import { TaskManagerApp } from './components/apps/TaskManagerApp';
import { TerminalApp } from './components/apps/TerminalApp';
import { TextEditorApp } from './components/apps/TextEditorApp';
import { WeatherApp } from './components/apps/WeatherApp';

const INITIAL_NOTIFICATIONS: OSNotification[] = [
  {
    id: 'welcome-notif',
    title: 'Welcome to NEXUS OS',
    body: 'Right-click the desktop to personalize, hover Maximize for Snap Layouts, or press Alt+Tab to switch windows.',
    appId: 'settings',
    timestamp: Date.now() - 120000,
    source: 'system',
  },
  {
    id: 'android-bridge-notif',
    title: 'SM-T225 Launcher Kit Ready',
    body: 'Native Capacitor & Kotlin source files are available in /android-native/ and Download Manager.',
    appId: 'appmanager',
    timestamp: Date.now() - 60000,
    source: 'android',
  },
];

const INITIAL_DOWNLOADS: DownloadItem[] = [
  {
    id: 'dl-guide',
    name: 'README_ANDROID_BUILD.md',
    category: 'Android APK Kit',
    sizeBytes: 4200,
    progress: 100,
    status: 'completed',
    createdAt: Date.now() - 3600000,
    contentGenerator: 'build-guide',
  },
  {
    id: 'dl-manifest',
    name: 'AndroidManifest.xml',
    category: 'Android APK Kit',
    sizeBytes: 3100,
    progress: 100,
    status: 'completed',
    createdAt: Date.now() - 3500000,
    contentGenerator: 'manifest',
  },
  {
    id: 'dl-plugin',
    name: 'NexusLauncherPlugin.kt',
    category: 'Android APK Kit',
    sizeBytes: 6800,
    progress: 100,
    status: 'completed',
    createdAt: Date.now() - 3400000,
    contentGenerator: 'kotlin-plugin',
  },
  {
    id: 'dl-backup',
    name: 'nexus-profile-backup.json',
    category: 'Configuration',
    sizeBytes: 980,
    progress: 100,
    status: 'completed',
    createdAt: Date.now() - 1800000,
    contentGenerator: 'config-backup',
  },
];

const INITIAL_EVENTS: CalendarEvent[] = [
  {
    id: 'evt-init-1',
    title: 'Test NEXUS APK on Galaxy Tab A7 Lite',
    date: new Date().toISOString().slice(0, 10),
    time: '14:00',
    notes: 'Verify freeform/split-screen flags in Developer Options.',
    color: '#0078d4',
  },
];

export default function App() {
  const [settings, setSettings] = useState<OSSettings>(() => ({
    ...DEFAULT_SETTINGS,
    ...loadPersisted<Partial<OSSettings>>('settings', {}),
  }));
  const [files, setFiles] = useState<FileNode[]>(() =>
    loadPersisted<FileNode[]>('files', INITIAL_FILES)
  );
  const [desktopItems, setDesktopItems] = useState<DesktopItem[]>(() => {
    const raw = loadPersisted<DesktopItem[]>('desktop_items', DEFAULT_DESKTOP_ITEMS);
    const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const h = typeof window !== 'undefined' ? window.innerHeight : 800;
    const initSettings = { ...DEFAULT_SETTINGS, ...loadPersisted<Partial<OSSettings>>('settings', {}) };
    const { maxCols, maxRows } = getDesktopGridMetrics(w, h, initSettings.iconSpacing);
    return clampDesktopItems(normalizeDesktopItems(raw), maxCols, maxRows);
  });
  const [savedPositions, setSavedPositions] = useState<Record<string, SavedWindowPosition>>(() =>
    loadPersisted<Record<string, SavedWindowPosition>>('win_positions', {})
  );
  const [events, setEvents] = useState<CalendarEvent[]>(() =>
    loadPersisted<CalendarEvent[]>('calendar_events', INITIAL_EVENTS)
  );
  const [downloads, setDownloads] = useState<DownloadItem[]>(INITIAL_DOWNLOADS);
  const [androidApps, setAndroidApps] = useState<AndroidAppEntry[]>(INITIAL_ANDROID_CATALOG);
  const [notifications, setNotifications] = useState<OSNotification[]>(INITIAL_NOTIFICATIONS);

  const [desktops, setDesktops] = useState<VirtualDesktop[]>([
    { id: 'desk-1', name: 'Desktop 1' },
  ]);
  const [activeDesktopId, setActiveDesktopId] = useState('desk-1');
  const [windows, setWindows] = useState<WindowState[]>([]);
  const [focusedInstanceId, setFocusedInstanceId] = useState<string | null>(null);
  const zCounterRef = useRef(20);

  // Overlays
  const [startOpen, setStartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchInitialQuery, setSearchInitialQuery] = useState('');
  const [taskViewOpen, setTaskViewOpen] = useState(false);
  const [quickSettingsOpen, setQuickSettingsOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [locked, setLocked] = useState(false);
  const [dragSnapPreview, setDragSnapPreview] = useState<SnapZone | null>(null);
  const [altTabState, setAltTabState] = useState<{ open: boolean; index: number }>({
    open: false,
    index: 0,
  });
  const [selectedIconId, setSelectedIconId] = useState<string | null>(null);
  const [refreshFlash, setRefreshFlash] = useState(false);
  const [toast, setToast] = useState<{ title: string; body: string } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const iconDraggedRef = useRef(false);
  const dndRef = useRef(Boolean(settings.gaming?.doNotDisturb));
  dndRef.current = Boolean(settings.gaming?.doNotDisturb);

  // Battery status (real Battery Status API where available)
  const [battery, setBattery] = useState<BatteryStatusInfo>({
    supported: false,
    level: 86,
    charging: false,
  });

  // Persist user data
  useEffect(() => {
    savePersisted('settings', settings);
  }, [settings]);
  useEffect(() => {
    savePersisted('files', files);
  }, [files]);
  useEffect(() => {
    savePersisted('desktop_items', desktopItems);
  }, [desktopItems]);
  useEffect(() => {
    savePersisted('win_positions', savedPositions);
  }, [savedPositions]);
  useEffect(() => {
    savePersisted('calendar_events', events);
  }, [events]);

  // Apply theme, accent, and font scale to root <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');

    const accent = ACCENT_PRESETS.find((a) => a.id === settings.accentId) ?? ACCENT_PRESETS[0];
    root.style.setProperty('--nexus-accent', accent.hex);
    root.style.setProperty('--nexus-accent-hover', accent.hover);
    root.style.setProperty('--nexus-accent-soft', `${accent.hex}24`);
    root.style.setProperty('--nexus-font-scale', String(settings.fontScale));

    if (!settings.animationsEnabled || settings.performanceMode) {
      root.classList.add('nexus-reduce-motion');
    } else {
      root.classList.remove('nexus-reduce-motion');
    }
  }, [settings.theme, settings.accentId, settings.fontScale, settings.animationsEnabled, settings.performanceMode]);

  // Real Battery Status API
  useEffect(() => {
    const nav = navigator as unknown as {
      getBattery?: () => Promise<{
        level: number;
        charging: boolean;
        addEventListener: (ev: string, fn: () => void) => void;
        removeEventListener: (ev: string, fn: () => void) => void;
      }>;
    };
    if (!nav.getBattery) return;
    let mounted = true;
    let mgr: Awaited<ReturnType<NonNullable<typeof nav.getBattery>>> | null = null;
    const sync = () => {
      if (!mgr || !mounted) return;
      setBattery({
        supported: true,
        level: Math.round(mgr.level * 100),
        charging: mgr.charging,
      });
    };
    nav
      .getBattery()
      .then((b) => {
        mgr = b;
        sync();
        b.addEventListener('levelchange', sync);
        b.addEventListener('chargingchange', sync);
      })
      .catch(() => {});
    return () => {
      mounted = false;
      if (mgr) {
        mgr.removeEventListener('levelchange', sync);
        mgr.removeEventListener('chargingchange', sync);
      }
    };
  }, []);

  // Native Android back button & low-memory recovery hooks
  useEffect(() => {
    const onBack = () => {
      if (locked) return;
      if (startOpen || searchOpen || taskViewOpen || quickSettingsOpen || notificationsOpen || contextMenu) {
        closeAllOverlays();
      } else if (focusedInstanceId) {
        minimizeWindow(focusedInstanceId);
      }
    };
    const onLowMem = () => {
      handleRecoverMemory();
    };
    window.addEventListener('nexusBackButton', onBack);
    window.addEventListener('nexusLowMemory', onLowMem);
    return () => {
      window.removeEventListener('nexusBackButton', onBack);
      window.removeEventListener('nexusLowMemory', onLowMem);
    };
  });

  // Query real installed Android apps on boot (APK runtime) and subscribe to live notifications
  const refreshAndroidApps = useCallback(async () => {
    const live = await fetchInstalledAndroidApps();
    if (live && live.length > 0) {
      setAndroidApps(live);
    }
  }, []);

  useEffect(() => {
    refreshAndroidApps().catch(() => {});
    const unsubscribe = subscribeAndroidNotifications(
      (notif) => {
        setNotifications((prev) => [notif, ...prev.filter((n) => n.id !== notif.id).slice(0, 29)]);
        if (!dndRef.current) {
          setToast({ title: notif.title, body: notif.body });
          if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
          toastTimerRef.current = window.setTimeout(() => setToast(null), 3800);
        }
      },
      (removedId) => {
        setNotifications((prev) =>
          prev.map((n) => (n.id === removedId ? { ...n, dismissed: true } : n))
        );
      }
    );
    return unsubscribe;
  }, [refreshAndroidApps]);

  // Reflow snapped, maximized, and floating windows + clamp desktop icons when viewport resizes or rotates
  useEffect(() => {
    const onResize = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const { maxCols, maxRows } = getDesktopGridMetrics(vw, vh, settings.iconSpacing);
      setDesktopItems((prev) => clampDesktopItems(prev, maxCols, maxRows));
      setWindows((prev) =>
        prev.map((w) => {
          if (vw < 768) {
            const full = getSnapRect('maximize', vw, vh);
            return { ...w, ...full, isMaximized: true };
          }
          if (w.snapZone) {
            return { ...w, ...getSnapRect(w.snapZone, vw, vh) };
          }
          if (w.isMaximized) {
            return { ...w, ...getSnapRect('maximize', vw, vh) };
          }
          const def = APPS[w.appId];
          const clamped = clampWindowRect(
            { x: w.x, y: w.y, width: w.width, height: w.height },
            def.minWidth,
            def.minHeight,
            vw,
            vh
          );
          return { ...w, ...clamped };
        })
      );
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [settings.iconSpacing]);

  useEffect(() => {
    const { maxCols, maxRows } = getDesktopGridMetrics(
      window.innerWidth,
      window.innerHeight,
      settings.iconSpacing
    );
    setDesktopItems((prev) => clampDesktopItems(prev, maxCols, maxRows));
  }, [settings.iconSpacing]);

  const updateSettings = useCallback((patch: Partial<OSSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      if (patch.brightness !== undefined) {
        setSystemBrightness(next.brightness).catch(() => {});
      }
      if (patch.volume !== undefined || patch.muted !== undefined) {
        setSystemVolume(next.muted ? 0 : next.volume).catch(() => {});
      }
      return next;
    });
  }, []);

  const pushNotification = useCallback(
    (title: string, body: string, appId?: AppId) => {
      const entry: OSNotification = {
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        body,
        appId,
        timestamp: Date.now(),
        source: 'system',
      };
      setNotifications((prev) => [entry, ...prev.slice(0, 29)]);
      if (settings.gaming?.doNotDisturb) {
        return;
      }
      setToast({ title, body });
      if (!settings.muted && settings.volume > 0) {
        playChime('notify', settings.volume / 100);
      }
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setToast(null), 3800);
    },
    [settings.muted, settings.volume, settings.gaming?.doNotDisturb]
  );

  const closeAllOverlays = useCallback(() => {
    setStartOpen(false);
    setSearchOpen(false);
    setTaskViewOpen(false);
    setQuickSettingsOpen(false);
    setNotificationsOpen(false);
    setContextMenu(null);
  }, []);

  const focusWindow = useCallback((instanceId: string) => {
    zCounterRef.current += 1;
    const z = zCounterRef.current;
    setFocusedInstanceId(instanceId);
    setWindows((prev) =>
      prev.map((w) =>
        w.instanceId === instanceId ? { ...w, zIndex: z, isMinimized: false } : w
      )
    );
  }, []);

  const openApp = useCallback(
    (appId: AppId, launchParam?: string) => {
      closeAllOverlays();
      const def = APPS[appId];

      const autoBoost = appId === 'gamecenter' && Boolean(settings.gaming?.autoBoostOnLaunch);

      setWindows((prev) => {
        const prepared = autoBoost
          ? prev.map((w) =>
              w.desktopId === activeDesktopId && w.appId !== 'gamecenter'
                ? { ...w, isMinimized: true }
                : w
            )
          : prev;

        if (def.singleton) {
          const existing = prepared.find((w) => w.appId === appId && w.desktopId === activeDesktopId);
          if (existing) {
            zCounterRef.current += 1;
            setFocusedInstanceId(existing.instanceId);
            return prepared.map((w) =>
              w.instanceId === existing.instanceId
                ? {
                    ...w,
                    isMinimized: false,
                    zIndex: zCounterRef.current,
                    launchParam: launchParam ?? w.launchParam,
                  }
                : w
            );
          }
        }

        const saved = savedPositions[appId];
        const fallback = computeInitialWindowRect(
          def.defaultWidth,
          def.defaultHeight,
          prepared.filter((w) => w.desktopId === activeDesktopId).length,
          window.innerWidth,
          window.innerHeight
        );
        const rect: WindowRect =
          saved && window.innerWidth >= 768
            ? {
                x: Math.min(saved.x, Math.max(0, window.innerWidth - 200)),
                y: Math.min(saved.y, Math.max(0, window.innerHeight - 160)),
                width: Math.min(saved.width, window.innerWidth - 16),
                height: Math.min(saved.height, window.innerHeight - 64),
              }
            : fallback;

        zCounterRef.current += 1;
        const instanceId = `${appId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        setFocusedInstanceId(instanceId);

        const nextWin: WindowState = {
          instanceId,
          appId,
          title: def.title,
          desktopId: activeDesktopId,
          ...rect,
          isMinimized: false,
          isMaximized: window.innerWidth < 768,
          zIndex: zCounterRef.current,
          launchParam,
        };
        return [...prepared, nextWin];
      });
    },
    [activeDesktopId, closeAllOverlays, savedPositions, settings.gaming?.autoBoostOnLaunch]
  );

  const closeWindow = useCallback((instanceId: string) => {
    setWindows((prev) => {
      const target = prev.find((w) => w.instanceId === instanceId);
      if (target && !target.isMaximized) {
        setSavedPositions((sp) => ({
          ...sp,
          [target.appId]: {
            x: target.x,
            y: target.y,
            width: target.width,
            height: target.height,
            snapZone: target.snapZone,
          },
        }));
      }
      return prev.filter((w) => w.instanceId !== instanceId);
    });
    setFocusedInstanceId((cur) => (cur === instanceId ? null : cur));
  }, []);

  const minimizeWindow = useCallback((instanceId: string) => {
    setWindows((prev) =>
      prev.map((w) => (w.instanceId === instanceId ? { ...w, isMinimized: true } : w))
    );
    setFocusedInstanceId((cur) => (cur === instanceId ? null : cur));
  }, []);

  const snapWindow = useCallback((instanceId: string, zone: SnapZone) => {
    const rect = getSnapRect(zone, window.innerWidth, window.innerHeight);
    zCounterRef.current += 1;
    setFocusedInstanceId(instanceId);
    setWindows((prev) =>
      prev.map((w) => {
        if (w.instanceId !== instanceId) return w;
        const prevRect =
          !w.isMaximized && !w.snapZone
            ? { x: w.x, y: w.y, width: w.width, height: w.height }
            : w.prevRect;
        return {
          ...w,
          ...rect,
          prevRect,
          isMinimized: false,
          isMaximized: zone === 'maximize',
          snapZone: zone,
          zIndex: zCounterRef.current,
        };
      })
    );
  }, []);

  const toggleMaximizeWindow = useCallback((instanceId: string) => {
    setWindows((prev) =>
      prev.map((w) => {
        if (w.instanceId !== instanceId) return w;
        if (w.isMaximized || w.snapZone) {
          const restore =
            w.prevRect ??
            computeInitialWindowRect(
              APPS[w.appId].defaultWidth,
              APPS[w.appId].defaultHeight,
              0,
              window.innerWidth,
              window.innerHeight
            );
          return { ...w, ...restore, isMaximized: false, snapZone: undefined };
        }
        const rect = getSnapRect('maximize', window.innerWidth, window.innerHeight);
        return {
          ...w,
          ...rect,
          prevRect: { x: w.x, y: w.y, width: w.width, height: w.height },
          isMaximized: true,
          snapZone: 'maximize',
        };
      })
    );
  }, []);

  const updateWindowRect = useCallback((instanceId: string, rect: WindowRect, clearSnap?: boolean) => {
    setWindows((prev) =>
      prev.map((w) =>
        w.instanceId === instanceId
          ? {
              ...w,
              ...rect,
              isMaximized: clearSnap ? false : w.isMaximized,
              snapZone: clearSnap ? undefined : w.snapZone,
            }
          : w
      )
    );
  }, []);

  const handleTaskbarAppClick = useCallback(
    (appId: AppId) => {
      const running = windows.filter((w) => w.appId === appId && w.desktopId === activeDesktopId);
      if (running.length === 0) {
        openApp(appId);
        return;
      }
      const top = [...running].sort((a, b) => b.zIndex - a.zIndex)[0];
      if (top.instanceId === focusedInstanceId && !top.isMinimized) {
        minimizeWindow(top.instanceId);
      } else {
        focusWindow(top.instanceId);
        closeAllOverlays();
      }
    },
    [windows, activeDesktopId, focusedInstanceId, openApp, minimizeWindow, focusWindow, closeAllOverlays]
  );

  const togglePinTaskbar = useCallback((appId: AppId) => {
    setSettings((prev) => {
      const exists = prev.pinnedTaskbarApps.includes(appId);
      return {
        ...prev,
        pinnedTaskbarApps: exists
          ? prev.pinnedTaskbarApps.filter((id) => id !== appId)
          : [...prev.pinnedTaskbarApps, appId],
      };
    });
  }, []);

  const toggleHideApp = useCallback((appId: AppId) => {
    setSettings((prev) => {
      const exists = prev.hiddenAppIds.includes(appId);
      return {
        ...prev,
        hiddenAppIds: exists
          ? prev.hiddenAppIds.filter((id) => id !== appId)
          : [...prev.hiddenAppIds, appId],
      };
    });
  }, []);

  const addDesktopShortcut = useCallback(
    (appId: AppId) => {
      const def = APPS[appId];
      if (desktopItems.some((i) => i.appId === appId)) {
        pushNotification('Shortcut exists', `${def.title} is already on the desktop.`);
        return;
      }
      const { maxCols, maxRows } = getDesktopGridMetrics(
        window.innerWidth,
        window.innerHeight,
        settings.iconSpacing
      );
      setDesktopItems((prev) => {
        const slot = findFreeDesktopSlot(prev, maxCols, maxRows);
        return [
          ...prev,
          {
            id: `desk-${appId}-${Date.now()}`,
            type: 'app',
            label: def.shortTitle === 'Files' ? 'File Explorer' : def.title,
            appId,
            col: slot.col,
            row: slot.row,
          },
        ];
      });
      pushNotification('Shortcut added', `Added ${def.title} to desktop.`);
    },
    [desktopItems, settings.iconSpacing, pushNotification]
  );

  const addAndroidShortcut = useCallback(
    (app: AndroidAppEntry) => {
      if (desktopItems.some((i) => i.type === 'android' && i.packageName === app.packageName)) {
        pushNotification('Shortcut exists', `${app.label} is already on your desktop.`);
        return;
      }
      const { maxCols, maxRows } = getDesktopGridMetrics(
        window.innerWidth,
        window.innerHeight,
        settings.iconSpacing
      );
      setDesktopItems((prev) => {
        const slot = findFreeDesktopSlot(prev, maxCols, maxRows);
        return [
          ...prev,
          {
            id: `desk-android-${app.packageName}-${Date.now()}`,
            type: 'android',
            label: app.label,
            packageName: app.packageName,
            col: slot.col,
            row: slot.row,
          },
        ];
      });
      pushNotification('Shortcut added', `Added ${app.label} shortcut to your homescreen.`);
    },
    [desktopItems, settings.iconSpacing, pushNotification]
  );

  const handleOpenAndroidApp = useCallback(
    async (app: AndroidAppEntry) => {
      const res = await launchAndroidApp(app, 'freeform');
      pushNotification(app.label, res.message, 'appmanager');
    },
    [pushNotification]
  );

  const handleRecoverMemory = useCallback(() => {
    // Keep only focused window open; minimize others to free rendering layers
    setWindows((prev) =>
      prev.map((w) =>
        w.instanceId === focusedInstanceId ? w : { ...w, isMinimized: true }
      )
    );
    updateSettings({ performanceMode: true, animationsEnabled: false });
    pushNotification(
      'Memory recovered',
      'Minimized background windows and enabled 3GB RAM Saver mode.'
    );
  }, [focusedInstanceId, updateSettings, pushNotification]);

  const handleShowDesktop = useCallback(() => {
    const deskWins = windows.filter((w) => w.desktopId === activeDesktopId);
    const anyVisible = deskWins.some((w) => !w.isMinimized);
    setWindows((prev) =>
      prev.map((w) =>
        w.desktopId === activeDesktopId ? { ...w, isMinimized: anyVisible } : w
      )
    );
    closeAllOverlays();
  }, [windows, activeDesktopId, closeAllOverlays]);

  // Global keyboard shortcuts (Alt+Tab, Alt+F4, Escape, Ctrl+Shift+Esc, Win+Arrow)
  useEffect(() => {
    const activeWins = windows
      .filter((w) => w.desktopId === activeDesktopId)
      .sort((a, b) => b.zIndex - a.zIndex);

    const onKeyDown = (e: KeyboardEvent) => {
      if (locked) return;

      if (e.altKey && e.key === 'Tab') {
        if (activeWins.length === 0) return;
        e.preventDefault();
        setAltTabState((prev) => ({
          open: true,
          index: prev.open ? (prev.index + 1) % activeWins.length : 1 % activeWins.length,
        }));
        return;
      }

      if (e.key === 'Escape') {
        closeAllOverlays();
        setAltTabState({ open: false, index: 0 });
        return;
      }

      if (e.altKey && e.key === 'F4' && focusedInstanceId) {
        e.preventDefault();
        closeWindow(focusedInstanceId);
        return;
      }

      if (e.ctrlKey && e.shiftKey && e.key === 'Escape') {
        e.preventDefault();
        openApp('taskmanager');
        return;
      }

      if (e.metaKey && focusedInstanceId) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          snapWindow(focusedInstanceId, 'left');
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          snapWindow(focusedInstanceId, 'right');
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          snapWindow(focusedInstanceId, 'maximize');
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          minimizeWindow(focusedInstanceId);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt' && altTabState.open) {
        const target = activeWins[altTabState.index];
        if (target) focusWindow(target.instanceId);
        setAltTabState({ open: false, index: 0 });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    windows,
    activeDesktopId,
    locked,
    focusedInstanceId,
    altTabState,
    closeAllOverlays,
    closeWindow,
    openApp,
    snapWindow,
    minimizeWindow,
    focusWindow,
  ]);

  const handleContextAction = (action: string, targetId?: string) => {
    switch (action) {
      case 'refresh':
        setRefreshFlash(true);
        window.setTimeout(() => setRefreshFlash(false), 180);
        break;
      case 'sort':
        setDesktopItems((prev) => {
          const { maxCols, maxRows } = getDesktopGridMetrics(
            window.innerWidth,
            window.innerHeight,
            settings.iconSpacing
          );
          const sorted = [...prev].sort((a, b) => a.label.localeCompare(b.label));
          return clampDesktopItems(
            sorted.map((it, idx) => ({
              ...it,
              col: Math.floor(idx / maxRows),
              row: idx % maxRows,
            })),
            maxCols,
            maxRows
          );
        });
        break;
      case 'new-folder': {
        const res = createNode(files, {
          parentId: 'docs',
          name: 'New Folder',
          type: 'folder',
        });
        setFiles(res.files);
        const { maxCols, maxRows } = getDesktopGridMetrics(
          window.innerWidth,
          window.innerHeight,
          settings.iconSpacing
        );
        setDesktopItems((prev) => {
          const slot = findFreeDesktopSlot(prev, maxCols, maxRows);
          return [
            ...prev,
            {
              id: `desk-folder-${Date.now()}`,
              type: 'folder',
              label: res.created.name,
              targetPath: res.created.id,
              col: slot.col,
              row: slot.row,
            },
          ];
        });
        pushNotification('Folder created', `Created "${res.created.name}" in Documents and desktop.`);
        break;
      }
      case 'personalize':
        openApp('settings', 'personalization');
        break;
      case 'display':
        openApp('settings', 'display');
        break;
      case 'next-wallpaper': {
        const idx = WALLPAPERS.findIndex((w) => w.id === settings.wallpaperId);
        const next = WALLPAPERS[(idx + 1) % WALLPAPERS.length];
        updateSettings({ wallpaperId: next.id, customWallpaperUrl: null });
        break;
      }
      case 'terminal':
        openApp('terminal');
        break;
      case 'add-shortcut':
        openApp('appmanager');
        break;
      case 'taskmanager':
        openApp('taskmanager');
        break;
      case 'open-item': {
        const item = desktopItems.find((i) => i.id === targetId);
        if (item?.type === 'android' && item.packageName) {
          const pkg = androidApps.find((a) => a.packageName === item.packageName);
          if (pkg) handleOpenAndroidApp(pkg);
        } else if (item?.appId) {
          openApp(item.appId);
        } else if (item?.targetPath) {
          openApp('explorer', item.targetPath);
        }
        break;
      }
      case 'pin-item': {
        const item = desktopItems.find((i) => i.id === targetId);
        if (item?.appId) togglePinTaskbar(item.appId);
        break;
      }
      case 'remove-item':
        if (targetId) setDesktopItems((prev) => prev.filter((i) => i.id !== targetId));
        break;
    }
  };

  // Dragging desktop icons to reposition on grid without triggering click launch
  const handleIconPointerDown = (e: React.PointerEvent, item: DesktopItem) => {
    if (e.button !== 0) return;
    setSelectedIconId(item.id);
    iconDraggedRef.current = false;
    const startX = e.clientX;
    const startY = e.clientY;
    let moved = false;
    const { cellW, cellH, maxCols, maxRows } = getDesktopGridMetrics(
      window.innerWidth,
      window.innerHeight,
      settings.iconSpacing
    );

    const onMove = (ev: PointerEvent) => {
      if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > 10) {
        moved = true;
        iconDraggedRef.current = true;
      }
    };
    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (moved) {
        const col = Math.min(maxCols - 1, Math.max(0, Math.floor((ev.clientX - 12) / cellW)));
        const row = Math.min(maxRows - 1, Math.max(0, Math.floor((ev.clientY - 12) / cellH)));
        setDesktopItems((prev) =>
          clampDesktopItems(
            prev.map((it) => (it.id === item.id ? { ...it, col, row } : it)),
            maxCols,
            maxRows
          )
        );
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const wallpaperUrl = useMemo(() => {
    if (settings.customWallpaperUrl) return settings.customWallpaperUrl;
    return (
      WALLPAPERS.find((w) => w.id === settings.wallpaperId)?.url ??
      WALLPAPERS[0].url
    );
  }, [settings.customWallpaperUrl, settings.wallpaperId]);

  const recentFiles = useMemo(
    () =>
      files
        .filter((f) => !f.trashed && f.type === 'file')
        .sort((a, b) => b.updatedAt - a.updatedAt),
    [files]
  );

  const visibleWindows = windows.filter((w) => w.desktopId === activeDesktopId);
  const altTabWindows = [...visibleWindows].sort((a, b) => b.zIndex - a.zIndex);
  const unreadNotifications = notifications.filter((n) => !n.dismissed).length;
  const estimatedRamUsedMb = windows.reduce(
    (sum, w) => sum + APPS[w.appId].estimatedRamMb,
    145
  );

  const iconCellW =
    settings.iconSpacing === 'compact' ? 84 : settings.iconSpacing === 'spacious' ? 112 : 96;
  const iconCellH =
    settings.iconSpacing === 'compact' ? 88 : settings.iconSpacing === 'spacious' ? 114 : 100;
  const iconGlyphSize =
    settings.iconSize === 'small' ? 32 : settings.iconSize === 'large' ? 46 : 38;

  const renderAppBody = (win: WindowState) => {
    switch (win.appId) {
      case 'settings':
        return (
          <SettingsApp
            settings={settings}
            files={files}
            battery={battery}
            androidApps={androidApps}
            shellRamMb={estimatedRamUsedMb}
            initialSection={win.launchParam}
            onUpdate={updateSettings}
            onNotify={pushNotification}
            onEmptyTrash={() => {
              setFiles((prev) => emptyTrash(prev));
              pushNotification('Recycle Bin', 'Emptied all deleted files.');
            }}
            onOpenApp={openApp}
            onRecoverMemory={handleRecoverMemory}
            onAddAndroidShortcut={addAndroidShortcut}
          />
        );
      case 'explorer':
        return (
          <FileExplorerApp
            files={files}
            initialFolderId={win.launchParam}
            onChangeFiles={setFiles}
            onOpenApp={openApp}
            onNotify={pushNotification}
          />
        );
      case 'calculator':
        return <CalculatorApp />;
      case 'notepad':
        return (
          <NotepadApp
            files={files}
            initialFileId={win.launchParam}
            onChangeFiles={setFiles}
            onNotify={pushNotification}
          />
        );
      case 'texteditor':
        return (
          <TextEditorApp
            files={files}
            initialFileId={win.launchParam}
            onChangeFiles={setFiles}
            onNotify={pushNotification}
          />
        );
      case 'photos':
        return (
          <PhotosApp
            files={files}
            initialFileId={win.launchParam}
            onChangeFiles={setFiles}
            onUpdateSettings={updateSettings}
            onNotify={pushNotification}
          />
        );
      case 'media':
        return (
          <MediaPlayerApp
            volume={settings.volume}
            muted={settings.muted}
            onVolumeChange={(v) => updateSettings({ volume: v, muted: false })}
            onToggleMute={() => updateSettings({ muted: !settings.muted })}
          />
        );
      case 'browser':
        return <BrowserApp onNotify={pushNotification} />;
      case 'terminal':
        return (
          <TerminalApp
            files={files}
            userName={settings.profile.name}
            theme={settings.theme}
            openWindowsCount={windows.length}
            estimatedRamUsedMb={estimatedRamUsedMb}
            onChangeFiles={setFiles}
            onOpenApp={openApp}
            onSetTheme={(t) => updateSettings({ theme: t })}
          />
        );
      case 'taskmanager':
        return (
          <TaskManagerApp
            windows={windows}
            performanceMode={settings.performanceMode}
            onFocusWindow={focusWindow}
            onMinimizeWindow={minimizeWindow}
            onCloseWindow={closeWindow}
            onRecoverMemory={handleRecoverMemory}
            onTogglePerformance={(v) =>
              updateSettings({ performanceMode: v, animationsEnabled: !v })
            }
          />
        );
      case 'calendar':
        return <CalendarApp events={events} onChangeEvents={setEvents} />;
      case 'clock':
        return (
          <ClockApp
            volume={settings.volume}
            muted={settings.muted}
            onNotify={pushNotification}
          />
        );
      case 'weather':
        return <WeatherApp />;
      case 'downloads':
        return (
          <DownloadManagerApp
            downloads={downloads}
            files={files}
            onChangeDownloads={setDownloads}
            onChangeFiles={setFiles}
            onNotify={pushNotification}
          />
        );
      case 'appmanager':
        return (
          <AppManagerApp
            settings={settings}
            androidApps={androidApps}
            desktopPackageNames={desktopItems
              .filter((i) => i.type === 'android' && i.packageName)
              .map((i) => i.packageName!)}
            onOpenApp={openApp}
            onTogglePinTaskbar={togglePinTaskbar}
            onToggleHideApp={toggleHideApp}
            onAddDesktopShortcut={addDesktopShortcut}
            onAddAndroidShortcut={addAndroidShortcut}
            onRefreshAndroidApps={refreshAndroidApps}
            onNotify={pushNotification}
          />
        );
      case 'recyclebin':
        return (
          <RecycleBinApp
            files={files}
            onChangeFiles={setFiles}
            onNotify={pushNotification}
          />
        );
      case 'gamecenter':
        return (
          <GameCenterApp
            performanceMode={settings.performanceMode}
            onTogglePerformance={(v) =>
              updateSettings({ performanceMode: v, animationsEnabled: !v })
            }
          />
        );
      case 'sysinfo':
        return <SystemInfoApp battery={battery} files={files} />;
      case 'controlpanel':
        return (
          <ControlPanelApp
            onOpenSettings={(sec) => openApp('settings', sec)}
            onOpenApp={openApp}
          />
        );
      case 'snipping':
        return (
          <SnippingToolApp
            wallpaperUrl={wallpaperUrl}
            files={files}
            onChangeFiles={setFiles}
            onNotify={pushNotification}
          />
        );
    }
  };

  return (
    <div
      data-graphics-quality={settings.gaming?.graphicsQuality ?? 'medium'}
      className={`relative h-screen w-screen overflow-hidden bg-[#0b1220] ${
        settings.gaming?.fastTouchResponse ? 'touch-manipulation' : ''
      }`}
      onContextMenu={(e) => {
        if ((e.target as HTMLElement).closest('[role="dialog"]')) return;
        e.preventDefault();
        closeAllOverlays();
        setContextMenu({ x: e.clientX, y: e.clientY, targetType: 'desktop' });
      }}
    >
      {/* Wallpaper */}
      <img
        src={wallpaperUrl}
        alt="Desktop wallpaper"
        referrerPolicy="no-referrer"
        className={`pointer-events-none fixed inset-0 h-full w-full select-none ${
          settings.wallpaperFit === 'contain'
            ? 'bg-black object-contain'
            : settings.wallpaperFit === 'fill'
            ? 'object-fill'
            : 'object-cover'
        }`}
      />
      <div
        className={`pointer-events-none fixed inset-0 transition-opacity duration-150 ${
          settings.theme === 'dark' ? 'bg-black/15' : 'bg-white/10'
        }`}
      />

      {/* Desktop Surface & Icons */}
      <main
        aria-label="Desktop workspace"
        className={`fixed top-0 left-0 right-0 bottom-12 overflow-hidden transition-opacity duration-150 ${
          refreshFlash ? 'opacity-70' : 'opacity-100'
        }`}
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            setSelectedIconId(null);
            closeAllOverlays();
          }
        }}
      >
        {desktopItems.map((item) => {
          if (item.appId && settings.hiddenAppIds.includes(item.appId)) return null;
          const selected = selectedIconId === item.id;
          const safeLeft = Math.max(12, 12 + Math.max(0, item.col) * iconCellW);
          const safeTop = Math.max(12, 12 + Math.max(0, item.row) * iconCellH);
          return (
            <button
              key={item.id}
              type="button"
              onPointerDown={(e) => handleIconPointerDown(e, item)}
              onClick={(e) => {
                e.stopPropagation();
                if (iconDraggedRef.current) {
                  iconDraggedRef.current = false;
                  return;
                }
                if (item.type === 'android' && item.packageName) {
                  const pkg = androidApps.find((a) => a.packageName === item.packageName);
                  if (pkg) handleOpenAndroidApp(pkg);
                } else if (item.appId) {
                  openApp(item.appId);
                } else if (item.targetPath) {
                  openApp('explorer', item.targetPath);
                }
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setSelectedIconId(item.id);
                setContextMenu({
                  x: e.clientX,
                  y: e.clientY,
                  targetType: 'icon',
                  targetId: item.id,
                });
              }}
              style={{
                left: `${safeLeft}px`,
                top: `${safeTop}px`,
                width: `${iconCellW - 8}px`,
              }}
              className={`absolute flex flex-col items-center gap-1.5 rounded-lg p-2 text-center transition-colors focus-visible:outline-2 focus-visible:outline-[var(--nexus-accent)] ${
                selected
                  ? 'bg-white/22 ring-1 ring-white/40'
                  : 'hover:bg-white/12'
              }`}
            >
              {item.type === 'android' && item.packageName ? (() => {
                const pkg = androidApps.find((a) => a.packageName === item.packageName);
                return (
                  <span
                    className="relative inline-flex shrink-0 items-center justify-center rounded-xl shadow-md"
                    style={{
                      width: iconGlyphSize,
                      height: iconGlyphSize,
                      backgroundColor: pkg?.iconBg ?? '#0078d4',
                    }}
                  >
                    {pkg?.iconBase64 ? (
                      <img
                        src={pkg.iconBase64}
                        alt=""
                        aria-hidden="true"
                        className="h-full w-full rounded-xl object-cover"
                      />
                    ) : (
                      <span className="text-xs font-bold text-white">
                        {pkg?.initials ?? item.label.slice(0, 2).toUpperCase()}
                      </span>
                    )}
                    <ShortcutArrowBadge size={Math.max(11, Math.round(iconGlyphSize * 0.34))} />
                  </span>
                );
              })() : (
                <AppIcon appId={item.type === 'folder' ? 'folder' : item.appId ?? 'explorer'} size={iconGlyphSize} />
              )}
              {settings.showDesktopLabels && (
                <span
                  className={`line-clamp-2 w-full text-[11px] font-medium leading-tight drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)] ${
                    settings.theme === 'light' && settings.wallpaperId === 'bloom-light'
                      ? 'text-slate-900 drop-shadow-[0_1px_1px_rgba(255,255,255,0.8)]'
                      : 'text-white'
                  }`}
                >
                  {item.label}
                </span>
              )}
            </button>
          );
        })}
      </main>

      {/* Edge-Drag Snap Preview Outline */}
      {dragSnapPreview && (() => {
        const r = getSnapRect(dragSnapPreview, window.innerWidth, window.innerHeight);
        return (
          <div
            style={{ left: r.x + 6, top: r.y + 6, width: r.width - 12, height: r.height - 12 }}
            className="pointer-events-none fixed z-[8000] rounded-xl border-2 border-[var(--nexus-accent)] bg-[var(--nexus-accent)]/20 backdrop-blur-sm transition-all duration-100"
          />
        );
      })()}

      {/* Open Windows */}
      {visibleWindows.map((win) => (
        <WindowFrame
          key={win.instanceId}
          win={win}
          isFocused={win.instanceId === focusedInstanceId}
          onFocus={() => focusWindow(win.instanceId)}
          onClose={() => closeWindow(win.instanceId)}
          onMinimize={() => minimizeWindow(win.instanceId)}
          onToggleMaximize={() => toggleMaximizeWindow(win.instanceId)}
          onSnap={(zone) => snapWindow(win.instanceId, zone)}
          onUpdateRect={(rect, clear) => updateWindowRect(win.instanceId, rect, clear)}
          onDragSnapPreview={setDragSnapPreview}
        >
          {renderAppBody(win)}
        </WindowFrame>
      ))}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="nexus-glass-strong animate-nexus-slide fixed bottom-16 right-4 z-[9100] w-80 max-w-[calc(100vw-32px)] rounded-xl border border-slate-300/70 p-3.5 shadow-2xl dark:border-white/15"
        >
          <div className="text-xs font-semibold text-slate-900 dark:text-white">{toast.title}</div>
          <div className="mt-0.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
            {toast.body}
          </div>
        </div>
      )}

      {/* Overlays */}
      {startOpen && (
        <StartMenu
          settings={settings}
          recentFiles={recentFiles}
          onClose={() => setStartOpen(false)}
          onOpenApp={openApp}
          onTogglePinTaskbar={togglePinTaskbar}
          onAddDesktopShortcut={addDesktopShortcut}
          onLock={() => setLocked(true)}
          onRestartShell={() => {
            setWindows([]);
            setFocusedInstanceId(null);
            pushNotification('NEXUS Shell restarted', 'Cleared open window layers to free memory.');
          }}
          onOpenAndroidPowerInfo={() =>
            pushNotification(
              'Android Power Menu',
              'Use the physical Power button on Galaxy Tab A7 Lite for shutdown or reboot (Android prohibits unprivileged launchers from powering off directly).'
            )
          }
          onOpenSearch={(q) => {
            setSearchInitialQuery(q);
            setSearchOpen(true);
          }}
        />
      )}

      {searchOpen && (
        <SearchOverlay
          initialQuery={searchInitialQuery}
          files={files}
          desktopItems={desktopItems}
          androidApps={androidApps}
          onClose={() => setSearchOpen(false)}
          onOpenApp={openApp}
          onOpenAndroidApp={handleOpenAndroidApp}
        />
      )}

      {taskViewOpen && (
        <TaskView
          desktops={desktops}
          activeDesktopId={activeDesktopId}
          windows={windows}
          wallpaperUrl={wallpaperUrl}
          onSelectDesktop={setActiveDesktopId}
          onAddDesktop={() => {
            const nextNum = desktops.length + 1;
            const id = `desk-${Date.now()}`;
            setDesktops((prev) => [...prev, { id, name: `Desktop ${nextNum}` }]);
            setActiveDesktopId(id);
          }}
          onRemoveDesktop={(id) => {
            if (desktops.length <= 1) return;
            const remaining = desktops.filter((d) => d.id !== id);
            setDesktops(remaining);
            setWindows((prev) =>
              prev.map((w) => (w.desktopId === id ? { ...w, desktopId: remaining[0].id } : w))
            );
            if (activeDesktopId === id) setActiveDesktopId(remaining[0].id);
          }}
          onFocusWindow={focusWindow}
          onCloseWindow={closeWindow}
          onMoveWindowToDesktop={(instanceId, desktopId) =>
            setWindows((prev) =>
              prev.map((w) => (w.instanceId === instanceId ? { ...w, desktopId } : w))
            )
          }
          onClose={() => setTaskViewOpen(false)}
        />
      )}

      {quickSettingsOpen && (
        <QuickSettings
          settings={settings}
          battery={battery}
          onUpdate={updateSettings}
          onOpenSettings={(sec) => openApp('settings', sec)}
          onNotify={pushNotification}
          onClose={() => setQuickSettingsOpen(false)}
        />
      )}

      {notificationsOpen && (
        <NotificationCenter
          notifications={notifications}
          onDismiss={(id) => {
            const target = notifications.find((n) => n.id === id);
            if (target?.source === 'android') {
              dismissAndroidNotification(id).catch(() => {});
            }
            setNotifications((prev) =>
              prev.map((n) => (n.id === id ? { ...n, dismissed: true } : n))
            );
          }}
          onClearAll={() => {
            notifications
              .filter((n) => n.source === 'android' && !n.dismissed)
              .forEach((n) => dismissAndroidNotification(n.id).catch(() => {}));
            setNotifications((prev) => prev.map((n) => ({ ...n, dismissed: true })));
          }}
          onOpenApp={openApp}
          onNotify={pushNotification}
          onClose={() => setNotificationsOpen(false)}
        />
      )}

      {contextMenu && (
        <ContextMenu
          menu={contextMenu}
          onClose={() => setContextMenu(null)}
          onAction={handleContextAction}
        />
      )}

      {altTabState.open && (
        <AltTabSwitcher windows={altTabWindows} selectedIndex={altTabState.index} />
      )}

      {/* Taskbar */}
      <Taskbar
        settings={settings}
        windows={windows}
        activeDesktopId={activeDesktopId}
        focusedInstanceId={focusedInstanceId}
        unreadNotifications={unreadNotifications}
        battery={battery}
        startOpen={startOpen}
        searchOpen={searchOpen}
        taskViewOpen={taskViewOpen}
        quickSettingsOpen={quickSettingsOpen}
        notificationsOpen={notificationsOpen}
        onToggleStart={() => {
          const next = !startOpen;
          closeAllOverlays();
          setStartOpen(next);
        }}
        onToggleSearch={() => {
          const next = !searchOpen;
          closeAllOverlays();
          setSearchInitialQuery('');
          setSearchOpen(next);
        }}
        onToggleTaskView={() => {
          const next = !taskViewOpen;
          closeAllOverlays();
          setTaskViewOpen(next);
        }}
        onToggleQuickSettings={() => {
          const next = !quickSettingsOpen;
          closeAllOverlays();
          setQuickSettingsOpen(next);
        }}
        onToggleNotifications={() => {
          const next = !notificationsOpen;
          closeAllOverlays();
          setNotificationsOpen(next);
        }}
        onTaskbarAppClick={handleTaskbarAppClick}
        onShowDesktop={handleShowDesktop}
      />

      {/* Live Gaming FPS & Performance Overlay */}
      {settings.gaming?.fpsOverlay && (
        <FpsOverlay
          batteryLevel={battery.level}
          gameMode={Boolean(settings.gaming?.gameMode)}
        />
      )}

      {/* Brightness & Night Light Visual Overlays */}
      {settings.brightness < 100 && (
        <div
          aria-hidden="true"
          style={{ opacity: Math.min(0.65, (100 - settings.brightness) / 100) }}
          className="pointer-events-none fixed inset-0 z-[9700] bg-black"
        />
      )}
      {settings.nightLight && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[9701] bg-amber-500/15 mix-blend-multiply"
        />
      )}

      {/* Lock Screen */}
      {locked && (
        <LockScreen
          wallpaperUrl={wallpaperUrl}
          profile={settings.profile}
          battery={battery}
          onUnlock={() => setLocked(false)}
        />
      )}
    </div>
  );
}
