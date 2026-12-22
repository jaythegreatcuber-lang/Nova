import { useState } from 'react';
import { Delete, History } from 'lucide-react';
import { evaluateExpression, formatCalcNumber } from '../../utils/calculator';

export function CalculatorApp() {
  const [mode, setMode] = useState<'standard' | 'scientific'>('standard');
  const [expr, setExpr] = useState('');
  const [display, setDisplay] = useState('0');
  const [memory, setMemory] = useState(0);
  const [history, setHistory] = useState<{ expr: string; res: string }[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [degrees, setDegrees] = useState(true);

  const append = (token: string) => {
    setExpr((prev) => {
      const next = prev === '' && display === 'Error' ? token : prev + token;
      return next;
    });
  };

  const evaluate = () => {
    const source = expr || display;
    try {
      const val = evaluateExpression(source, degrees);
      const formatted = formatCalcNumber(val);
      setHistory((prev) => [{ expr: source, res: formatted }, ...prev.slice(0, 19)]);
      setDisplay(formatted);
      setExpr(String(val));
    } catch (err) {
      setDisplay(err instanceof Error ? err.message : 'Error');
      setExpr('');
    }
  };

  const clearAll = () => {
    setExpr('');
    setDisplay('0');
  };

  const backspace = () => {
    setExpr((prev) => prev.slice(0, -1));
  };

  const standardButtons = [
    { label: 'C', action: clearAll, cls: 'text-rose-600 dark:text-rose-400' },
    { label: '(', action: () => append('(') },
    { label: ')', action: () => append(')') },
    { label: '÷', action: () => append('÷') },
    { label: '7', action: () => append('7'), num: true },
    { label: '8', action: () => append('8'), num: true },
    { label: '9', action: () => append('9'), num: true },
    { label: '×', action: () => append('×') },
    { label: '4', action: () => append('4'), num: true },
    { label: '5', action: () => append('5'), num: true },
    { label: '6', action: () => append('6'), num: true },
    { label: '−', action: () => append('−') },
    { label: '1', action: () => append('1'), num: true },
    { label: '2', action: () => append('2'), num: true },
    { label: '3', action: () => append('3'), num: true },
    { label: '+', action: () => append('+') },
    { label: '0', action: () => append('0'), num: true, span: true },
    { label: '.', action: () => append('.'), num: true },
    { label: '=', action: evaluate, primary: true },
  ];

  const sciButtons = [
    { label: degrees ? 'DEG' : 'RAD', action: () => setDegrees((d) => !d) },
    { label: 'sin', action: () => append('sin(') },
    { label: 'cos', action: () => append('cos(') },
    { label: 'tan', action: () => append('tan(') },
    { label: '√', action: () => append('sqrt(') },
    { label: 'xʸ', action: () => append('^') },
    { label: 'log', action: () => append('log(') },
    { label: 'ln', action: () => append('ln(') },
    { label: 'π', action: () => append('pi') },
    { label: 'e', action: () => append('e') },
    { label: 'n!', action: () => append('!') },
    { label: '%', action: () => append('%') },
  ];

  return (
    <div className="flex h-full flex-col bg-slate-50 p-3 text-slate-900 dark:bg-[#191d24] dark:text-slate-100">
      {/* Header */}
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-0.5 text-xs dark:bg-white/8">
          {(['standard', 'scientific'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`rounded-md px-2.5 py-1 font-medium capitalize transition-colors ${
                mode === m
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-white/15 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setShowHistory((v) => !v)}
          aria-label="Toggle calculation history"
          className={`rounded-md p-1.5 ${showHistory ? 'nexus-accent-soft-bg nexus-accent-text' : 'hover:bg-black/8 dark:hover:bg-white/10'}`}
        >
          <History size={16} />
        </button>
      </div>

      {/* Display */}
      <div className="mb-2 flex flex-col items-end justify-end rounded-xl bg-white px-4 py-3 text-right shadow-inner dark:bg-black/30">
        <div className="min-h-[18px] w-full truncate font-mono text-xs text-slate-500">
          {expr || ' '}
        </div>
        <div className="w-full truncate font-mono text-3xl font-semibold tabular-nums">
          {expr || display}
        </div>
      </div>

      {/* Memory row */}
      <div className="mb-2 flex items-center justify-between text-[11px] font-medium">
        <div className="flex gap-1">
          {[
            { l: 'MC', fn: () => setMemory(0) },
            { l: 'MR', fn: () => setExpr((p) => p + String(memory)) },
            {
              l: 'M+',
              fn: () => {
                try {
                  setMemory((m) => m + evaluateExpression(expr || display, degrees));
                } catch {}
              },
            },
            {
              l: 'M-',
              fn: () => {
                try {
                  setMemory((m) => m - evaluateExpression(expr || display, degrees));
                } catch {}
              },
            },
          ].map((b) => (
            <button
              key={b.l}
              type="button"
              onClick={b.fn}
              className="rounded px-2 py-1 hover:bg-black/8 dark:hover:bg-white/10"
            >
              {b.l}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={backspace}
          aria-label="Backspace"
          className="rounded p-1 hover:bg-black/8 dark:hover:bg-white/10"
        >
          <Delete size={15} />
        </button>
      </div>

      {showHistory ? (
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto rounded-xl bg-white p-3 dark:bg-black/25">
          {history.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">No calculations yet.</p>
          ) : (
            history.map((h, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setExpr(h.res.replace(/,/g, ''));
                  setShowHistory(false);
                }}
                className="block w-full rounded-lg p-2 text-right hover:bg-slate-100 dark:hover:bg-white/8"
              >
                <div className="font-mono text-[11px] text-slate-500">{h.expr} =</div>
                <div className="font-mono text-base font-semibold tabular-nums">{h.res}</div>
              </button>
            ))
          )}
        </div>
      ) : (
        <div className="min-h-0 flex-1 flex flex-col gap-1.5">
          {mode === 'scientific' && (
            <div className="grid grid-cols-4 gap-1.5">
              {sciButtons.map((b) => (
                <button
                  key={b.label}
                  type="button"
                  onClick={b.action}
                  className="h-9 rounded-lg border border-slate-200 bg-white/80 text-xs font-medium hover:bg-slate-100 dark:border-white/8 dark:bg-white/6 dark:hover:bg-white/12"
                >
                  {b.label}
                </button>
              ))}
            </div>
          )}

          <div className="grid min-h-0 flex-1 grid-cols-4 gap-1.5">
            {standardButtons.map((b) => (
              <button
                key={b.label}
                type="button"
                onClick={b.action}
                className={`flex items-center justify-center rounded-lg text-base font-semibold transition-colors ${
                  b.span ? 'col-span-2' : ''
                } ${
                  b.primary
                    ? 'nexus-accent-bg text-white'
                    : b.num
                    ? 'border border-slate-200 bg-white text-slate-900 hover:bg-slate-100 dark:border-white/8 dark:bg-white/10 dark:text-white dark:hover:bg-white/15'
                    : 'border border-slate-200 bg-slate-100/90 text-slate-800 hover:bg-slate-200/80 dark:border-white/8 dark:bg-white/5 dark:text-slate-100 dark:hover:bg-white/12'
                } ${b.cls ?? ''}`}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
