import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import type { CalendarEvent } from '../../types/os';

interface CalendarAppProps {
  events: CalendarEvent[];
  onChangeEvents: (next: CalendarEvent[]) => void;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function CalendarApp({ events, onChangeEvents }: CalendarAppProps) {
  const today = new Date();
  const [viewMonth, setViewMonth] = useState(new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(toIsoDate(today));
  const [title, setTitle] = useState('');
  const [time, setTime] = useState('09:00');
  const [notes, setNotes] = useState('');

  const cells = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDow = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const out: { iso: string; day: number; inMonth: boolean }[] = [];

    const prevDays = new Date(year, month, 0).getDate();
    for (let i = firstDow - 1; i >= 0; i--) {
      const d = new Date(year, month - 1, prevDays - i);
      out.push({ iso: toIsoDate(d), day: d.getDate(), inMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      out.push({ iso: toIsoDate(d), day, inMonth: true });
    }
    while (out.length % 7 !== 0) {
      const d = new Date(year, month + 1, out.length - firstDow - daysInMonth + 1);
      out.push({ iso: toIsoDate(d), day: d.getDate(), inMonth: false });
    }
    return out;
  }, [viewMonth]);

  const dayEvents = events.filter((e) => e.date === selectedDate).sort((a, b) => a.time.localeCompare(b.time));

  const addEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onChangeEvents([
      ...events,
      {
        id: `evt-${Date.now()}`,
        title: title.trim(),
        date: selectedDate,
        time,
        notes: notes.trim(),
        color: '#0078d4',
      },
    ]);
    setTitle('');
    setNotes('');
  };

  return (
    <div className="flex h-full flex-col bg-white text-slate-900 sm:flex-row dark:bg-[#191d24] dark:text-slate-100">
      <div className="flex min-w-0 flex-1 flex-col p-4">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-lg font-semibold">
            {viewMonth.toLocaleDateString([], { month: 'long', year: 'numeric' })}
          </h1>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => {
                setViewMonth(new Date(today.getFullYear(), today.getMonth(), 1));
                setSelectedDate(toIsoDate(today));
              }}
              className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium dark:border-white/15"
            >
              Today
            </button>
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))}
              className="rounded-md p-1.5 hover:bg-slate-100 dark:hover:bg-white/10"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))}
              className="rounded-md p-1.5 hover:bg-slate-100 dark:hover:bg-white/10"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-500">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-7 gap-1">
          {cells.map((c) => {
            const count = events.filter((e) => e.date === c.iso).length;
            const isSelected = c.iso === selectedDate;
            const isToday = c.iso === toIsoDate(today);
            return (
              <button
                key={c.iso}
                type="button"
                onClick={() => setSelectedDate(c.iso)}
                className={`flex flex-col items-start justify-between rounded-lg border p-2 text-left text-xs transition-colors ${
                  isSelected
                    ? 'border-[var(--nexus-accent)] nexus-accent-soft-bg'
                    : 'border-slate-200/70 hover:bg-slate-100 dark:border-white/8 dark:hover:bg-white/6'
                } ${!c.inMonth ? 'opacity-40' : ''}`}
              >
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-full tabular-nums ${
                    isToday ? 'nexus-accent-bg font-semibold text-white' : 'font-medium'
                  }`}
                >
                  {c.day}
                </span>
                {count > 0 && (
                  <span className="text-[10px] font-medium nexus-accent-text tabular-nums">
                    {count} event{count > 1 ? 's' : ''}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Agenda pane */}
      <aside className="flex w-full shrink-0 flex-col border-t border-slate-200 bg-slate-50 p-4 sm:w-64 sm:border-l sm:border-t-0 dark:border-white/10 dark:bg-[#141820]">
        <div className="mb-3 text-sm font-semibold tabular-nums">{selectedDate}</div>
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto">
          {dayEvents.length === 0 ? (
            <p className="py-4 text-xs text-slate-500">No events scheduled.</p>
          ) : (
            dayEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex items-start justify-between gap-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs dark:border-white/10 dark:bg-white/6"
              >
                <div className="min-w-0">
                  <div className="font-medium truncate">{ev.title}</div>
                  <div className="text-[11px] text-slate-500 tabular-nums">{ev.time}</div>
                  {ev.notes && <div className="mt-1 text-[11px] text-slate-500">{ev.notes}</div>}
                </div>
                <button
                  type="button"
                  aria-label={`Delete ${ev.title}`}
                  onClick={() => onChangeEvents(events.filter((x) => x.id !== ev.id))}
                  className="text-slate-400 hover:text-rose-500"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))
          )}
        </div>

        <form onSubmit={addEvent} className="mt-3 space-y-2 border-t border-slate-200 pt-3 dark:border-white/10">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Event title"
            aria-label="Event title"
            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-white/15 dark:bg-black/30"
          />
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            aria-label="Event time"
            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-white/15 dark:bg-black/30"
          />
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Notes (optional)"
            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-white/15 dark:bg-black/30"
          />
          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-1.5 nexus-accent-bg rounded-md py-2 text-xs font-medium text-white"
          >
            <Plus size={13} /> Add event
          </button>
        </form>
      </aside>
    </div>
  );
}
