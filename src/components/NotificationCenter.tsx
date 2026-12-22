import { useMemo, useState } from 'react';
import { BellOff, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { AppId, OSNotification } from '../types/os';
import { openNotificationAccessSettings } from '../utils/androidBridge';

interface NotificationCenterProps {
  notifications: OSNotification[];
  onDismiss: (id: string) => void;
  onClearAll: () => void;
  onOpenApp: (appId: AppId) => void;
  onNotify?: (title: string, body: string) => void;
  onClose: () => void;
}

export function NotificationCenter({
  notifications,
  onDismiss,
  onClearAll,
  onOpenApp,
  onNotify,
  onClose,
}: NotificationCenterProps) {
  const [showHistory, setShowHistory] = useState(false);
  const [viewMonth, setViewMonth] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const activeList = useMemo(
    () => notifications.filter((n) => (showHistory ? true : !n.dismissed)),
    [notifications, showHistory]
  );

  const today = new Date();
  const calendarDays = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDow = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: { day: number; inMonth: boolean; isToday: boolean }[] = [];

    const prevDays = new Date(year, month, 0).getDate();
    for (let i = firstDow - 1; i >= 0; i--) {
      cells.push({ day: prevDays - i, inMonth: false, isToday: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        day: d,
        inMonth: true,
        isToday:
          d === today.getDate() &&
          month === today.getMonth() &&
          year === today.getFullYear(),
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ day: cells.length - firstDow - daysInMonth + 1, inMonth: false, isToday: false });
    }
    return cells;
  }, [viewMonth, today]);

  return (
    <div
      className="fixed inset-0 z-[8550]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-label="Notification center and calendar"
        className="animate-nexus-slide fixed bottom-14 right-3 flex max-h-[calc(100vh-76px)] w-[min(360px,calc(100vw-24px))] flex-col gap-3"
      >
        {/* Notifications Card */}
        <div className="nexus-glass-strong flex min-h-[200px] max-h-[340px] flex-col overflow-hidden rounded-xl border border-slate-300/70 shadow-2xl dark:border-white/12">
          <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3 dark:border-white/10">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Notifications
              </span>
              <button
                type="button"
                onClick={() => setShowHistory((v) => !v)}
                className="text-[11px] font-medium nexus-accent-text hover:underline"
              >
                {showHistory ? 'Active only' : 'History'}
              </button>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  openNotificationAccessSettings().then((msg) => onNotify?.('Notification Access', msg))
                }
                className="rounded-md px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-black/6 dark:text-slate-300 dark:hover:bg-white/10"
              >
                Access
              </button>
              {notifications.some((n) => !n.dismissed) && (
                <button
                  type="button"
                  onClick={onClearAll}
                  className="rounded-md px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-black/6 dark:text-slate-300 dark:hover:bg-white/10"
                >
                  Clear all
                </button>
              )}
            </div>
          </div>

          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
            {activeList.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center text-slate-500 dark:text-slate-400">
                <BellOff size={22} className="mb-2 opacity-60" />
                <p className="text-xs font-medium">No new notifications</p>
                <p className="mt-1 text-[11px]">
                  Android notifications sync automatically when Notification Access is enabled in the APK.
                </p>
              </div>
            ) : (
              activeList.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-lg border border-slate-200/80 bg-white/75 p-3 dark:border-white/8 dark:bg-white/6 ${
                    n.dismissed ? 'opacity-60' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (n.appId) {
                          onOpenApp(n.appId);
                          onClose();
                        }
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {n.title}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
                        {n.body}
                      </p>
                      <div className="mt-1 text-[10px] text-slate-400">
                        {n.source === 'android' ? 'Android' : 'NEXUS OS'} ·{' '}
                        {new Date(n.timestamp).toLocaleTimeString([], {
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </div>
                    </button>
                    {!n.dismissed && (
                      <button
                        type="button"
                        aria-label={`Dismiss ${n.title}`}
                        onClick={() => onDismiss(n.id)}
                        className="rounded-md p-1 text-slate-400 hover:bg-black/8 hover:text-slate-800 dark:hover:bg-white/10 dark:hover:text-white"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Calendar Card */}
        <div className="nexus-glass-strong rounded-xl border border-slate-300/70 p-4 shadow-2xl dark:border-white/12">
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                onOpenApp('calendar');
                onClose();
              }}
              className="text-xs font-semibold text-slate-900 hover:underline dark:text-slate-100"
            >
              {viewMonth.toLocaleDateString([], { month: 'long', year: 'numeric' })}
            </button>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() =>
                  setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))
                }
                className="rounded-md p-1 text-slate-600 hover:bg-black/6 dark:text-slate-300 dark:hover:bg-white/10"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() =>
                  setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))
                }
                className="rounded-md p-1 text-slate-600 hover:bg-black/6 dark:text-slate-300 dark:hover:bg-white/10"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-slate-500 dark:text-slate-400">
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs">
            {calendarDays.map((c, idx) => (
              <div
                key={idx}
                className={`flex h-8 items-center justify-center rounded-full tabular-nums ${
                  c.isToday
                    ? 'nexus-accent-bg font-semibold text-white'
                    : c.inMonth
                    ? 'text-slate-800 dark:text-slate-200'
                    : 'text-slate-400/60 dark:text-slate-500/60'
                }`}
              >
                {c.day}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
