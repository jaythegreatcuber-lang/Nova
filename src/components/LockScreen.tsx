import { useEffect, useState } from 'react';
import { LockOpen } from 'lucide-react';
import type { BatteryStatusInfo, LocalProfile } from '../types/os';

interface LockScreenProps {
  wallpaperUrl: string;
  profile: LocalProfile;
  battery: BatteryStatusInfo;
  onUnlock: () => void;
}

export function LockScreen({ wallpaperUrl, profile, battery, onUnlock }: LockScreenProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') onUnlock();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('keydown', onKey);
    };
  }, [onUnlock]);

  return (
    <div className="fixed inset-0 z-[9900] flex flex-col items-center justify-between overflow-hidden bg-slate-950 text-white">
      <img
        src={wallpaperUrl}
        alt="Lock screen background"
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover brightness-[0.65] blur-[2px] scale-105"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/60" />

      <div className="relative z-10 mt-20 text-center">
        <div className="text-7xl font-semibold tracking-tight tabular-nums sm:text-8xl">
          {now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: false })}
        </div>
        <div className="mt-2 text-lg font-medium text-white/90">
          {now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}
        </div>
      </div>

      <div className="relative z-10 mb-14 flex flex-col items-center gap-4">
        <img
          src={profile.avatarUrl}
          alt={profile.name}
          referrerPolicy="no-referrer"
          className="h-20 w-20 rounded-full border-2 border-white/40 object-cover shadow-2xl"
        />
        <div className="text-lg font-semibold">{profile.name}</div>
        <button
          type="button"
          onClick={onUnlock}
          className="inline-flex items-center gap-2 rounded-full bg-white/20 px-6 py-2.5 text-sm font-medium text-white backdrop-blur-md transition-colors hover:bg-white/30"
        >
          <LockOpen size={16} /> Unlock desktop
        </button>
        <div className="text-xs text-white/75 tabular-nums">
          Battery {battery.level}% {battery.charging ? '· Charging' : ''}
        </div>
      </div>
    </div>
  );
}
