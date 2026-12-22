import {
  Activity,
  Calendar,
  Clock,
  CloudSun,
  Cpu,
  Download,
  Image as ImageIcon,
  NotebookPen,
  Play,
  Scissors,
  SlidersHorizontal,
} from 'lucide-react';
import { APPS } from '../constants/apps';
import type { AppId } from '../types/os';

interface AppIconProps {
  appId: AppId | 'folder';
  size?: number;
  className?: string;
}

export function AppIcon({ appId, size = 24, className = '' }: AppIconProps) {
  if (appId === 'folder') {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center ${className}`}
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        <WinFolderGlyph size={size} />
      </span>
    );
  }

  switch (appId) {
    case 'explorer':
      return (
        <span
          className={`inline-flex shrink-0 items-center justify-center ${className}`}
          style={{ width: size, height: size }}
          aria-hidden="true"
        >
          <WinFileExplorerGlyph size={size} />
        </span>
      );
    case 'settings':
      return (
        <span
          className={`inline-flex shrink-0 items-center justify-center ${className}`}
          style={{ width: size, height: size }}
          aria-hidden="true"
        >
          <WinSettingsGlyph size={size} />
        </span>
      );
    case 'recyclebin':
      return (
        <span
          className={`inline-flex shrink-0 items-center justify-center ${className}`}
          style={{ width: size, height: size }}
          aria-hidden="true"
        >
          <WinRecycleBinGlyph size={size} />
        </span>
      );
    case 'notepad':
      return (
        <span
          className={`inline-flex shrink-0 items-center justify-center ${className}`}
          style={{ width: size, height: size }}
          aria-hidden="true"
        >
          <WinNotepadGlyph size={size} />
        </span>
      );
    case 'calculator':
      return (
        <span
          className={`inline-flex shrink-0 items-center justify-center ${className}`}
          style={{ width: size, height: size }}
          aria-hidden="true"
        >
          <WinCalculatorGlyph size={size} />
        </span>
      );
    case 'terminal':
      return (
        <span
          className={`inline-flex shrink-0 items-center justify-center ${className}`}
          style={{ width: size, height: size }}
          aria-hidden="true"
        >
          <WinTerminalGlyph size={size} />
        </span>
      );
    case 'appmanager':
      return (
        <span
          className={`inline-flex shrink-0 items-center justify-center ${className}`}
          style={{ width: size, height: size }}
          aria-hidden="true"
        >
          <WinStoreGlyph size={size} />
        </span>
      );
    case 'gamecenter':
      return (
        <span
          className={`inline-flex shrink-0 items-center justify-center ${className}`}
          style={{ width: size, height: size }}
          aria-hidden="true"
        >
          <WinGamepadGlyph size={size} />
        </span>
      );
    case 'browser':
      return (
        <span
          className={`inline-flex shrink-0 items-center justify-center rounded-full bg-white shadow-sm ${className}`}
          style={{ width: size, height: size, padding: Math.max(1, Math.round(size * 0.05)) }}
          aria-hidden="true"
        >
          <ChromeGlyph size={Math.round(size * 0.9)} />
        </span>
      );
  }

  const def = APPS[appId];
  const iconSize = Math.round(size * 0.58);

  const renderGlyph = () => {
    switch (appId) {
      case 'texteditor':
        return <NotebookPen size={iconSize} strokeWidth={2} />;
      case 'photos':
        return <ImageIcon size={iconSize} strokeWidth={2} />;
      case 'media':
        return <Play size={iconSize} strokeWidth={2} fill="currentColor" />;
      case 'taskmanager':
        return <Activity size={iconSize} strokeWidth={2.2} />;
      case 'calendar':
        return <Calendar size={iconSize} strokeWidth={2} />;
      case 'clock':
        return <Clock size={iconSize} strokeWidth={2} />;
      case 'weather':
        return <CloudSun size={iconSize} strokeWidth={2} />;
      case 'downloads':
        return <Download size={iconSize} strokeWidth={2.2} />;
      case 'sysinfo':
        return <Cpu size={iconSize} strokeWidth={2} />;
      case 'controlpanel':
        return <SlidersHorizontal size={iconSize} strokeWidth={2} />;
      case 'snipping':
        return <Scissors size={iconSize} strokeWidth={2} />;
    }
  };

  // Fluent layered gradient squircle for secondary system utilities
  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden text-white shadow-[0_3px_8px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.38)] ${className}`}
      style={{
        width: size,
        height: size,
        background: `linear-gradient(145deg, ${def.accent}, color-mix(in srgb, ${def.accent} 62%, #091325))`,
        borderRadius: Math.max(6, Math.round(size * 0.24)),
      }}
      aria-hidden="true"
    >
      <span className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-white/12" />
      {renderGlyph()}
    </span>
  );
}

/** Tiny classic Windows shortcut overlay arrow placed at bottom-left of shortcut icons */
export function ShortcutArrowBadge({ size = 12 }: { size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute -bottom-0.5 -left-0.5 inline-flex items-center justify-center rounded-[3px] border border-slate-300/90 bg-white/95 shadow-sm"
      style={{ width: size, height: size }}
    >
      <svg width={size * 0.78} height={size * 0.78} viewBox="0 0 12 12" fill="none">
        <path
          d="M2.2 9.4C2.6 5.9 4.9 4.3 8.8 4.3M8.8 4.3L6.6 2.2M8.8 4.3L6.6 6.4"
          stroke="#0078d4"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

/** Authentic Windows 11 yellow layered folder */
export function WinFolderGlyph({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="wf-back" x1="0" y1="6" x2="0" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F5BA36" />
          <stop offset="100%" stopColor="#CE8B0F" />
        </linearGradient>
        <linearGradient id="wf-front" x1="0" y1="15" x2="0" y2="41" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFDE6A" />
          <stop offset="100%" stopColor="#F4B223" />
        </linearGradient>
      </defs>
      <path d="M5 11.5C5 9.567 6.567 8 8.5 8H18.1C19.12 8 20.09 8.445 20.76 9.218L23 11.8H39.5C41.433 11.8 43 13.367 43 15.3V36.5C43 38.433 41.433 40 39.5 40H8.5C6.567 40 5 38.433 5 36.5V11.5Z" fill="url(#wf-back)" />
      <rect x="8" y="13.5" width="32" height="4" rx="2" fill="#FFF7D6" fillOpacity="0.85" />
      <path d="M5 17.5C5 15.567 6.567 14 8.5 14H18.6C19.6 14 20.56 13.58 21.23 12.84L22.3 11.66C22.97 10.92 23.92 10.5 24.92 10.5H39.5C41.433 10.5 43 12.067 43 14V36.5C43 38.433 41.433 40 39.5 40H8.5C6.567 40 5 38.433 5 36.5V17.5Z" fill="url(#wf-front)" />
      <path d="M5 35.5H43V36.5C43 38.433 41.433 40 39.5 40H8.5C6.567 40 5 38.433 5 36.5V35.5Z" fill="#D59212" fillOpacity="0.45" />
    </svg>
  );
}

/** Authentic Windows 11 File Explorer icon (folder + signature blue taskbar latch) */
export function WinFileExplorerGlyph({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <WinFolderGlyph size={48} />
      <rect x="14.5" y="29" width="19" height="12.5" rx="3" fill="#0078D4" />
      <rect x="14.5" y="29" width="19" height="4.2" rx="2.1" fill="#38BDF8" fillOpacity="0.55" />
      <rect x="18" y="37" width="12" height="2" rx="1" fill="#FFFFFF" fillOpacity="0.92" />
    </svg>
  );
}

/** Authentic Windows 11 Settings metallic gear */
export function WinSettingsGlyph({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="ws-gear" x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#94A3B8" />
          <stop offset="48%" stopColor="#64748B" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
        <linearGradient id="ws-core" x1="14" y1="14" x2="34" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0078D4" />
        </linearGradient>
      </defs>
      <path
        d="M21.4 4.5C21.6 3.6 22.4 3 23.3 3H24.7C25.6 3 26.4 3.6 26.6 4.5L27.4 8C28.8 8.3 30.1 8.8 31.3 9.6L34.4 7.7C35.2 7.2 36.2 7.3 36.8 8L37.9 9.1C38.6 9.7 38.7 10.7 38.2 11.5L36.3 14.6C37.1 15.8 37.6 17.1 37.9 18.5L41.4 19.3C42.3 19.5 42.9 20.3 42.9 21.2V22.6C42.9 23.5 42.3 24.3 41.4 24.5L37.9 25.3C37.6 26.7 37.1 28 36.3 29.2L38.2 32.3C38.7 33.1 38.6 34.1 37.9 34.7L36.8 35.8C36.2 36.5 35.2 36.6 34.4 36.1L31.3 34.2C30.1 35 28.8 35.5 27.4 35.8L26.6 39.3C26.4 40.2 25.6 40.8 24.7 40.8H23.3C22.4 40.8 21.6 40.2 21.4 39.3L20.6 35.8C19.2 35.5 17.9 35 16.7 34.2L13.6 36.1C12.8 36.6 11.8 36.5 11.2 35.8L10.1 34.7C9.4 34.1 9.3 33.1 9.8 32.3L11.7 29.2C10.9 28 10.4 26.7 10.1 25.3L6.6 24.5C5.7 24.3 5.1 23.5 5.1 22.6V21.2C5.1 20.3 5.7 19.5 6.6 19.3L10.1 18.5C10.4 17.1 10.9 15.8 11.7 14.6L9.8 11.5C9.3 10.7 9.4 9.7 10.1 9.1L11.2 8C11.8 7.3 12.8 7.2 13.6 7.7L16.7 9.6C17.9 8.8 19.2 8.3 20.6 8L21.4 4.5Z"
        fill="url(#ws-gear)"
        transform="translate(0 2)"
      />
      <circle cx="24" cy="24" r="10.5" fill="url(#ws-core)" />
      <circle cx="24" cy="24" r="6" fill="#0F172A" />
      <circle cx="24" cy="24" r="5" fill="#E2E8F0" fillOpacity="0.16" />
    </svg>
  );
}

/** Authentic Windows 11 translucent glass Recycle Bin */
export function WinRecycleBinGlyph({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="rb-body" x1="12" y1="12" x2="36" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.92" />
          <stop offset="55%" stopColor="#94A3B8" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#475569" stopOpacity="0.95" />
        </linearGradient>
      </defs>
      <path d="M18 11L21 8L26 10L29 7.5L32 12H16L18 11Z" fill="#F8FAFC" />
      <path d="M12 13H36L33.4 39.2C33.15 41.36 31.32 43 29.15 43H18.85C16.68 43 14.85 41.36 14.6 39.2L12 13Z" fill="url(#rb-body)" stroke="#CBD5E1" strokeWidth="1" />
      <ellipse cx="24" cy="13" rx="12.5" ry="3.4" fill="#CBD5E1" stroke="#FFFFFF" strokeWidth="0.9" />
      <path d="M24 21L27 26H21L24 21Z" fill="#0284C7" fillOpacity="0.72" />
      <path d="M18 30H24.5L22.5 34.5L18 30Z" fill="#0EA5E9" fillOpacity="0.72" />
      <path d="M30 30L27.2 35L25.2 31L30 30Z" fill="#0369A1" fillOpacity="0.78" />
      <rect x="17" y="16" width="2.2" height="22" rx="1.1" fill="#FFFFFF" fillOpacity="0.35" />
    </svg>
  );
}

/** Authentic Windows 11 Notepad icon */
export function WinNotepadGlyph({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="np-top" x1="8" y1="6" x2="40" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#0284C7" />
        </linearGradient>
      </defs>
      <rect x="9" y="8" width="30" height="35" rx="5" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1" />
      <path d="M9 13C9 10.239 11.239 8 14 8H34C36.761 8 39 10.239 39 13V17.5H9V13Z" fill="url(#np-top)" />
      {[15, 21, 27, 33].map((x) => (
        <rect key={x} x={x} y="4.5" width="3.2" height="7.5" rx="1.6" fill="#0369A1" />
      ))}
      <rect x="15" y="23" width="18" height="2.4" rx="1.2" fill="#94A3B8" />
      <rect x="15" y="29" width="14" height="2.4" rx="1.2" fill="#94A3B8" />
      <rect x="15" y="35" width="18" height="2.4" rx="1.2" fill="#CBD5E1" />
    </svg>
  );
}

/** Authentic Windows 11 Calculator icon */
export function WinCalculatorGlyph({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect x="8" y="4" width="32" height="40" rx="6" fill="#475569" />
      <rect x="8" y="4" width="32" height="40" rx="6" stroke="#94A3B8" strokeOpacity="0.4" />
      <rect x="12" y="8.5" width="24" height="10" rx="2.5" fill="#E2E8F0" />
      <rect x="12" y="22.5" width="6.5" height="5" rx="1.5" fill="#CBD5E1" />
      <rect x="20.75" y="22.5" width="6.5" height="5" rx="1.5" fill="#CBD5E1" />
      <rect x="29.5" y="22.5" width="6.5" height="5" rx="1.5" fill="#CBD5E1" />
      <rect x="12" y="29.5" width="6.5" height="5" rx="1.5" fill="#CBD5E1" />
      <rect x="20.75" y="29.5" width="6.5" height="5" rx="1.5" fill="#CBD5E1" />
      <rect x="12" y="36.2" width="15.2" height="4.8" rx="1.5" fill="#CBD5E1" />
      <rect x="29.5" y="29.5" width="6.5" height="11.5" rx="1.8" fill="#0EA5E9" />
    </svg>
  );
}

/** Authentic Windows 11 Terminal icon */
export function WinTerminalGlyph({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect x="4" y="8" width="40" height="32" rx="5.5" fill="#1E293B" stroke="#475569" strokeWidth="1" />
      <path d="M4 13.5C4 10.462 6.462 8 9.5 8H38.5C41.538 8 44 10.462 44 13.5V16H4V13.5Z" fill="#334155" />
      <rect x="10" y="10.8" width="12" height="2.8" rx="1.2" fill="#94A3B8" fillOpacity="0.65" />
      <path d="M12.5 23L19 27.5L12.5 32" stroke="#F8FAFC" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="22" y="30" width="10" height="3" rx="1.5" fill="#38BDF8" />
    </svg>
  );
}

/** Authentic Windows 11 Microsoft Store-inspired App Manager bag */
export function WinStoreGlyph({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M16 14V11C16 7.686 18.686 5 22 5H26C29.314 5 32 7.686 32 11V14" stroke="#64748B" strokeWidth="3.2" strokeLinecap="round" />
      <rect x="6" y="13" width="36" height="30" rx="5" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="1" />
      <rect x="17" y="21" width="6.2" height="6.2" rx="1" fill="#F25022" />
      <rect x="24.8" y="21" width="6.2" height="6.2" rx="1" fill="#7FBA00" />
      <rect x="17" y="28.8" width="6.2" height="6.2" rx="1" fill="#00A4EF" />
      <rect x="24.8" y="28.8" width="6.2" height="6.2" rx="1" fill="#FFB900" />
    </svg>
  );
}

/** Authentic Windows 11 Gaming / Xbox-inspired controller emblem */
export function WinGamepadGlyph({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="wg-bg" x1="6" y1="8" x2="42" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#818CF8" />
          <stop offset="100%" stopColor="#4F46E5" />
        </linearGradient>
      </defs>
      <rect x="5" y="5" width="38" height="38" rx="10" fill="url(#wg-bg)" />
      <path
        d="M15.5 21H32.5C35.8 21 38 23.8 37.3 27.1L36 32.2C35.6 33.8 33.9 34.7 32.4 33.9L28.5 31.8H19.5L15.6 33.9C14.1 34.7 12.4 33.8 12 32.2L10.7 27.1C10 23.8 12.2 21 15.5 21Z"
        fill="#FFFFFF"
      />
      <path d="M16.5 26.5H20.5M18.5 24.5V28.5" stroke="#4F46E5" strokeWidth="2.1" strokeLinecap="round" />
      <circle cx="29.5" cy="25.2" r="1.4" fill="#10B981" />
      <circle cx="32.2" cy="27.2" r="1.4" fill="#EF4444" />
      <circle cx="26.8" cy="27.2" r="1.4" fill="#3B82F6" />
      <circle cx="29.5" cy="29.2" r="1.4" fill="#F59E0B" />
    </svg>
  );
}

/** Crisp multicolor Chrome-inspired circular emblem */
export function ChromeGlyph({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="#FFFFFF" />
      <path d="M24 2C32.4 2 39.7 6.7 43.4 13.6H24C18.5 13.6 13.9 18.1 13.6 23.6L6.3 10.9C10.3 5.5 16.7 2 24 2Z" fill="#EA4335" />
      <path d="M43.4 13.6C45.1 16.7 46 20.2 46 24C46 35.6 37 45.1 25.6 45.9L34.4 30.7C35.4 28.7 36 26.4 36 24C36 19.6 33.6 15.8 30.1 13.6H43.4Z" fill="#FBBC05" />
      <path d="M25.6 45.9C25.1 46 24.5 46 24 46C11.8 46 2 36.2 2 24C2 19.1 3.6 14.5 6.3 10.9L15.1 26.1C15.9 30.8 19.6 34.4 24.3 34.4C27.2 34.4 29.8 33.2 31.7 31.2L34.4 30.7L25.6 45.9Z" fill="#34A853" />
      <circle cx="24" cy="24" r="10.2" fill="#FFFFFF" />
      <circle cx="24" cy="24" r="8.2" fill="#1A73E8" />
    </svg>
  );
}

/** Authentic Windows 11 4-pane blue Start logo */
export function NexusStartGlyph({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="win-start-grad" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60CDFF" />
          <stop offset="100%" stopColor="#0078D4" />
        </linearGradient>
      </defs>
      <rect x="2.5" y="2.5" width="8.8" height="8.8" rx="1.4" fill="url(#win-start-grad)" />
      <rect x="12.7" y="2.5" width="8.8" height="8.8" rx="1.4" fill="url(#win-start-grad)" />
      <rect x="2.5" y="12.7" width="8.8" height="8.8" rx="1.4" fill="url(#win-start-grad)" />
      <rect x="12.7" y="12.7" width="8.8" height="8.8" rx="1.4" fill="url(#win-start-grad)" />
    </svg>
  );
}
