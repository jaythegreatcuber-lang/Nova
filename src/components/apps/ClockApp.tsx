import { useEffect, useState } from 'react';
import { Bell, Pause, Play, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { playChime } from '../../utils/audioSynth';

interface ClockAppProps {
  volume: number;
  muted: boolean;
  onNotify: (title: string, body: string) => void;
}

const WORLD_ZONES = [
  { city: 'Manila', tz: 'Asia/Manila' },
  { city: 'Tokyo', tz: 'Asia/Tokyo' },
  { city: 'London', tz: 'Europe/London' },
  { city: 'New York', tz: 'America/New_York' },
  { city: 'San Francisco', tz: 'America/Los_Angeles' },
];

export function ClockApp({ volume, muted, onNotify }: ClockAppProps) {
  const [tab, setTab] = useState<'clock' | 'stopwatch' | 'timer' | 'alarms'>('clock');
  const [now, setNow] = useState(() => new Date());

  // Stopwatch
  const [swMs, setSwMs] = useState(0);
  const [swRunning, setSwRunning] = useState(false);
  const [laps, setLaps] = useState<number[]>([]);

  // Timer
  const [timerInputMin, setTimerInputMin] = useState(5);
  const [timerLeftSec, setTimerLeftSec] = useState(300);
  const [timerRunning, setTimerRunning] = useState(false);

  // Alarms
  const [alarms, setAlarms] = useState<{ id: string; time: string; label: string; enabled: boolean }[]>([
    { id: 'al-1', time: '07:00', label: 'Morning focus', enabled: false },
  ]);
  const [newAlarmTime, setNewAlarmTime] = useState('08:30');
  const [newAlarmLabel, setNewAlarmLabel] = useState('Alarm');

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!swRunning) return;
    const start = Date.now() - swMs;
    const id = window.setInterval(() => setSwMs(Date.now() - start), 50);
    return () => window.clearInterval(id);
  }, [swRunning]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerLeftSec((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          if (!muted) playChime('alarm', volume / 100);
          onNotify('Timer finished', 'Your countdown timer reached 00:00.');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, muted, volume, onNotify]);

  const formatSw = (ms: number) => {
    const mins = Math.floor(ms / 60000);
    const secs = Math.floor((ms % 60000) / 1000);
    const cs = Math.floor((ms % 1000) / 10);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="flex h-full flex-col bg-white text-slate-900 dark:bg-[#191d24] dark:text-slate-100">
      <div className="flex gap-1 border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-white/10 dark:bg-[#141820]">
        {(['clock', 'stopwatch', 'timer', 'alarms'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`rounded-md px-3 py-1.5 font-medium capitalize ${
              tab === t ? 'nexus-accent-bg text-white' : 'hover:bg-slate-200/70 dark:hover:bg-white/10'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-6">
        {tab === 'clock' && (
          <div className="space-y-6">
            <div className="text-center">
              <div className="font-mono text-5xl font-semibold tabular-nums">
                {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </div>
              <div className="mt-1 text-sm text-slate-500">
                {now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {WORLD_ZONES.map((z) => (
                <div
                  key={z.tz}
                  className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 dark:border-white/10"
                >
                  <div>
                    <div className="text-sm font-medium">{z.city}</div>
                    <div className="text-[11px] text-slate-500">{z.tz}</div>
                  </div>
                  <div className="font-mono text-base font-semibold tabular-nums">
                    {now.toLocaleTimeString([], { timeZone: z.tz, hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'stopwatch' && (
          <div className="flex flex-col items-center gap-5">
            <div className="font-mono text-5xl font-semibold tabular-nums">{formatSw(swMs)}</div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setSwRunning((r) => !r)}
                className="inline-flex items-center gap-1.5 nexus-accent-bg rounded-lg px-5 py-2 text-xs font-medium text-white"
              >
                {swRunning ? <Pause size={14} /> : <Play size={14} />}
                {swRunning ? 'Pause' : 'Start'}
              </button>
              <button
                type="button"
                disabled={!swRunning && swMs === 0}
                onClick={() => setLaps((prev) => [swMs, ...prev])}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium disabled:opacity-40 dark:border-white/15"
              >
                Lap
              </button>
              <button
                type="button"
                onClick={() => {
                  setSwRunning(false);
                  setSwMs(0);
                  setLaps([]);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-white/15"
              >
                <RotateCcw size={13} /> Reset
              </button>
            </div>
            {laps.length > 0 && (
              <div className="w-full max-w-xs divide-y divide-slate-200 text-xs dark:divide-white/10">
                {laps.map((l, idx) => (
                  <div key={idx} className="flex justify-between py-2 font-mono tabular-nums">
                    <span className="text-slate-500">Lap {laps.length - idx}</span>
                    <span>{formatSw(l)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'timer' && (
          <div className="flex flex-col items-center gap-5">
            <div className="font-mono text-6xl font-semibold tabular-nums">{formatTimer(timerLeftSec)}</div>
            <div className="flex items-center gap-2 text-xs">
              <span>Minutes:</span>
              <input
                type="number"
                min={1}
                max={120}
                value={timerInputMin}
                onChange={(e) => {
                  const m = Math.max(1, Number(e.target.value));
                  setTimerInputMin(m);
                  if (!timerRunning) setTimerLeftSec(m * 60);
                }}
                className="w-20 rounded-md border border-slate-300 bg-transparent px-2.5 py-1.5 font-mono dark:border-white/15"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setTimerRunning((r) => !r)}
                className="inline-flex items-center gap-1.5 nexus-accent-bg rounded-lg px-5 py-2 text-xs font-medium text-white"
              >
                {timerRunning ? <Pause size={14} /> : <Play size={14} />}
                {timerRunning ? 'Pause' : 'Start'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTimerRunning(false);
                  setTimerLeftSec(timerInputMin * 60);
                }}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium dark:border-white/15"
              >
                Reset
              </button>
            </div>
          </div>
        )}

        {tab === 'alarms' && (
          <div className="mx-auto max-w-md space-y-4">
            <div className="flex gap-2">
              <input
                type="time"
                value={newAlarmTime}
                onChange={(e) => setNewAlarmTime(e.target.value)}
                className="rounded-md border border-slate-300 bg-transparent px-2.5 py-1.5 text-xs dark:border-white/15"
              />
              <input
                type="text"
                value={newAlarmLabel}
                onChange={(e) => setNewAlarmLabel(e.target.value)}
                className="flex-1 rounded-md border border-slate-300 bg-transparent px-2.5 py-1.5 text-xs dark:border-white/15"
              />
              <button
                type="button"
                onClick={() =>
                  setAlarms((prev) => [
                    ...prev,
                    { id: `al-${Date.now()}`, time: newAlarmTime, label: newAlarmLabel || 'Alarm', enabled: true },
                  ])
                }
                className="inline-flex items-center gap-1 nexus-accent-bg rounded-md px-3 py-1.5 text-xs font-medium text-white"
              >
                <Plus size={13} /> Add
              </button>
            </div>

            <div className="space-y-2">
              {alarms.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 dark:border-white/10"
                >
                  <div className="flex items-center gap-3">
                    <Bell size={16} className={a.enabled ? 'nexus-accent-text' : 'text-slate-400'} />
                    <div>
                      <div className="font-mono text-lg font-semibold tabular-nums">{a.time}</div>
                      <div className="text-[11px] text-slate-500">{a.label}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={a.enabled}
                      onChange={(e) =>
                        setAlarms((prev) =>
                          prev.map((x) => (x.id === a.id ? { ...x, enabled: e.target.checked } : x))
                        )
                      }
                      className="h-4 w-4 accent-[var(--nexus-accent)]"
                    />
                    <button
                      type="button"
                      aria-label={`Delete alarm ${a.label}`}
                      onClick={() => setAlarms((prev) => prev.filter((x) => x.id !== a.id))}
                      className="text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
