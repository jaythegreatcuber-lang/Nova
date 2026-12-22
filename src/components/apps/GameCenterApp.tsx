import { useCallback, useEffect, useState } from 'react';
import { RotateCcw, Zap } from 'lucide-react';

interface GameCenterAppProps {
  performanceMode: boolean;
  onTogglePerformance: (val: boolean) => void;
}

// --- Lightweight 2048 Logic ---
function spawnTile(grid: number[]): number[] {
  const empty = grid.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0);
  if (empty.length === 0) return grid;
  const pick = empty[Math.floor(Math.random() * empty.length)];
  const next = [...grid];
  next[pick] = Math.random() < 0.9 ? 2 : 4;
  return next;
}

function slideRow(row: number[]): { row: number[]; gained: number } {
  const nonZero = row.filter((v) => v !== 0);
  const out: number[] = [];
  let gained = 0;
  for (let i = 0; i < nonZero.length; i++) {
    if (nonZero[i] === nonZero[i + 1]) {
      const merged = nonZero[i] * 2;
      out.push(merged);
      gained += merged;
      i++;
    } else {
      out.push(nonZero[i]);
    }
  }
  while (out.length < 4) out.push(0);
  return { row: out, gained };
}

function init2048(): number[] {
  return spawnTile(spawnTile(Array(16).fill(0)));
}

// --- Lightweight Minesweeper Logic (8x8, 9 mines) ---
const MS_SIZE = 8;
const MS_MINES = 9;
interface MsCell {
  mine: boolean;
  revealed: boolean;
  flagged: boolean;
  adj: number;
}

function createBoard(): MsCell[] {
  const cells: MsCell[] = Array.from({ length: MS_SIZE * MS_SIZE }, () => ({
    mine: false,
    revealed: false,
    flagged: false,
    adj: 0,
  }));
  let placed = 0;
  while (placed < MS_MINES) {
    const idx = Math.floor(Math.random() * cells.length);
    if (!cells[idx].mine) {
      cells[idx].mine = true;
      placed++;
    }
  }
  for (let r = 0; r < MS_SIZE; r++) {
    for (let c = 0; c < MS_SIZE; c++) {
      let count = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < MS_SIZE && nc >= 0 && nc < MS_SIZE && cells[nr * MS_SIZE + nc].mine) {
            count++;
          }
        }
      }
      cells[r * MS_SIZE + c].adj = count;
    }
  }
  return cells;
}

export function GameCenterApp({ performanceMode, onTogglePerformance }: GameCenterAppProps) {
  const [game, setGame] = useState<'2048' | 'minesweeper'>('2048');

  // 2048 state
  const [grid, setGrid] = useState<number[]>(() => init2048());
  const [score, setScore] = useState(0);

  // Minesweeper state
  const [board, setBoard] = useState<MsCell[]>(() => createBoard());
  const [msStatus, setMsStatus] = useState<'playing' | 'won' | 'lost'>('playing');

  const move2048 = useCallback(
    (dir: 'left' | 'right' | 'up' | 'down') => {
      let changed = false;
      let gainedTotal = 0;
      const next = [...grid];

      for (let i = 0; i < 4; i++) {
        const line: number[] = [];
        for (let j = 0; j < 4; j++) {
          const idx =
            dir === 'left'
              ? i * 4 + j
              : dir === 'right'
              ? i * 4 + (3 - j)
              : dir === 'up'
              ? j * 4 + i
              : (3 - j) * 4 + i;
          line.push(grid[idx]);
        }
        const { row, gained } = slideRow(line);
        gainedTotal += gained;
        for (let j = 0; j < 4; j++) {
          const idx =
            dir === 'left'
              ? i * 4 + j
              : dir === 'right'
              ? i * 4 + (3 - j)
              : dir === 'up'
              ? j * 4 + i
              : (3 - j) * 4 + i;
          if (next[idx] !== row[j]) changed = true;
          next[idx] = row[j];
        }
      }

      if (changed) {
        setGrid(spawnTile(next));
        setScore((s) => s + gainedTotal);
      }
    },
    [grid]
  );

  useEffect(() => {
    if (game !== '2048') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') move2048('left');
      else if (e.key === 'ArrowRight') move2048('right');
      else if (e.key === 'ArrowUp') move2048('up');
      else if (e.key === 'ArrowDown') move2048('down');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [game, move2048]);

  const revealMs = (idx: number) => {
    if (msStatus !== 'playing' || board[idx].flagged || board[idx].revealed) return;
    const next = board.map((c) => ({ ...c }));
    if (next[idx].mine) {
      next.forEach((c) => {
        if (c.mine) c.revealed = true;
      });
      setBoard(next);
      setMsStatus('lost');
      return;
    }

    const queue = [idx];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (next[cur].revealed || next[cur].flagged) continue;
      next[cur].revealed = true;
      if (next[cur].adj === 0) {
        const r = Math.floor(cur / MS_SIZE);
        const c = cur % MS_SIZE;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < MS_SIZE && nc >= 0 && nc < MS_SIZE) {
              const ni = nr * MS_SIZE + nc;
              if (!next[ni].revealed && !next[ni].mine) queue.push(ni);
            }
          }
        }
      }
    }
    setBoard(next);
    const won = next.every((c) => c.mine || c.revealed);
    if (won) setMsStatus('won');
  };

  const toggleFlag = (e: React.MouseEvent, idx: number) => {
    e.preventDefault();
    if (msStatus !== 'playing' || board[idx].revealed) return;
    setBoard((prev) => prev.map((c, i) => (i === idx ? { ...c, flagged: !c.flagged } : c)));
  };

  const tileColor = (v: number) => {
    if (v === 0) return 'bg-slate-200/70 dark:bg-white/8';
    if (v === 2) return 'bg-sky-100 text-sky-900';
    if (v === 4) return 'bg-sky-200 text-sky-950';
    if (v === 8) return 'bg-blue-400 text-white';
    if (v === 16) return 'bg-blue-500 text-white';
    if (v === 32) return 'bg-indigo-500 text-white';
    return 'bg-violet-600 text-white';
  };

  return (
    <div className="flex h-full flex-col bg-slate-50 text-slate-900 dark:bg-[#151821] dark:text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5 text-xs dark:border-white/10 dark:bg-[#141820]">
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setGame('2048')}
            className={`rounded-md px-3 py-1.5 font-medium ${
              game === '2048' ? 'nexus-accent-bg text-white' : 'hover:bg-slate-100 dark:hover:bg-white/10'
            }`}
          >
            2048
          </button>
          <button
            type="button"
            onClick={() => setGame('minesweeper')}
            className={`rounded-md px-3 py-1.5 font-medium ${
              game === 'minesweeper' ? 'nexus-accent-bg text-white' : 'hover:bg-slate-100 dark:hover:bg-white/10'
            }`}
          >
            Minesweeper
          </button>
        </div>

        <button
          type="button"
          onClick={() => onTogglePerformance(!performanceMode)}
          className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1 font-medium ${
            performanceMode
              ? 'nexus-accent-bg border-transparent text-white'
              : 'border-slate-300 dark:border-white/15'
          }`}
        >
          <Zap size={13} /> Performance mode {performanceMode ? 'On' : 'Off'}
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto p-4">
        {game === '2048' ? (
          <div className="flex w-full max-w-xs flex-col items-center gap-3">
            <div className="flex w-full items-center justify-between text-xs">
              <span className="font-mono font-semibold tabular-nums">Score: {score}</span>
              <button
                type="button"
                onClick={() => {
                  setGrid(init2048());
                  setScore(0);
                }}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 dark:border-white/15"
              >
                <RotateCcw size={12} /> New game
              </button>
            </div>

            <div className="grid w-full grid-cols-4 gap-2 rounded-xl bg-slate-300/60 p-2 dark:bg-black/40">
              {grid.map((v, i) => (
                <div
                  key={i}
                  className={`flex aspect-square items-center justify-center rounded-lg font-mono text-lg font-bold tabular-nums ${tileColor(
                    v
                  )}`}
                >
                  {v > 0 ? v : ''}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-1.5 pt-1 text-xs">
              <div />
              <button
                type="button"
                onClick={() => move2048('up')}
                className="rounded-md border border-slate-300 px-3 py-1.5 dark:border-white/15"
              >
                Up
              </button>
              <div />
              <button
                type="button"
                onClick={() => move2048('left')}
                className="rounded-md border border-slate-300 px-3 py-1.5 dark:border-white/15"
              >
                Left
              </button>
              <button
                type="button"
                onClick={() => move2048('down')}
                className="rounded-md border border-slate-300 px-3 py-1.5 dark:border-white/15"
              >
                Down
              </button>
              <button
                type="button"
                onClick={() => move2048('right')}
                className="rounded-md border border-slate-300 px-3 py-1.5 dark:border-white/15"
              >
                Right
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <div className="flex w-full items-center justify-between text-xs">
              <span className="font-medium">
                {msStatus === 'won'
                  ? 'You cleared the board!'
                  : msStatus === 'lost'
                  ? 'Mine triggered'
                  : 'Right-click to flag'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setBoard(createBoard());
                  setMsStatus('playing');
                }}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 dark:border-white/15"
              >
                <RotateCcw size={12} /> Reset
              </button>
            </div>

            <div className="grid grid-cols-8 gap-1 rounded-xl bg-slate-300/60 p-2 dark:bg-black/40">
              {board.map((cell, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => revealMs(i)}
                  onContextMenu={(e) => toggleFlag(e, i)}
                  className={`flex h-8 w-8 items-center justify-center rounded text-xs font-bold tabular-nums transition-colors ${
                    cell.revealed
                      ? cell.mine
                        ? 'bg-rose-600 text-white'
                        : 'bg-white text-slate-800 dark:bg-white/10 dark:text-slate-100'
                      : 'bg-slate-400/55 hover:bg-slate-400/80 dark:bg-white/20 dark:hover:bg-white/30'
                  }`}
                >
                  {cell.revealed ? (cell.mine ? '*' : cell.adj > 0 ? cell.adj : '') : cell.flagged ? 'F' : ''}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
