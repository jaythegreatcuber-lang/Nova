import { useEffect, useRef, useState } from 'react';
import type { AppId, FileNode, ThemeMode } from '../../types/os';
import { getPathString } from '../../utils/filesystem';
import { runTerminalCommand } from '../../utils/terminal';

interface TermEntry {
  id: string;
  prompt: string;
  command: string;
  output: string;
}

interface TerminalAppProps {
  files: FileNode[];
  userName: string;
  theme: ThemeMode;
  openWindowsCount: number;
  estimatedRamUsedMb: number;
  onChangeFiles: (next: FileNode[]) => void;
  onOpenApp: (appId: AppId) => void;
  onSetTheme: (theme: ThemeMode) => void;
}

export function TerminalApp({
  files,
  userName,
  theme,
  openWindowsCount,
  estimatedRamUsedMb,
  onChangeFiles,
  onOpenApp,
  onSetTheme,
}: TerminalAppProps) {
  const [cwdId, setCwdId] = useState('root');
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [histCursor, setHistCursor] = useState(-1);
  const [entries, setEntries] = useState<TermEntry[]>([
    {
      id: 'boot',
      prompt: '',
      command: '',
      output: 'NEXUS OS Terminal · Type "help" for available commands.',
    },
  ]);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [entries]);

  const promptPath = getPathString(files, cwdId);

  const submit = () => {
    const cmd = input;
    const res = runTerminalCommand(cmd, {
      cwdId,
      files,
      userName,
      theme,
      openWindowsCount,
      estimatedRamUsedMb,
      history,
    });

    if (cmd.trim()) {
      setHistory((prev) => [...prev.slice(-40), cmd.trim()]);
    }
    setHistCursor(-1);
    setInput('');

    if (res.clear) {
      setEntries([]);
    } else {
      setEntries((prev) => [
        ...prev,
        { id: `t-${Date.now()}-${Math.random()}`, prompt: promptPath, command: cmd, output: res.output },
      ]);
    }

    if (res.nextCwdId) setCwdId(res.nextCwdId);
    if (res.nextFiles) onChangeFiles(res.nextFiles);
    if (res.openAppId) onOpenApp(res.openAppId);
    if (res.setTheme) onSetTheme(res.setTheme);
  };

  return (
    <div className="flex h-full flex-col bg-[#0e1218] font-mono text-[13px] text-slate-100">
      <div ref={scrollRef} className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4 leading-relaxed">
        {entries.map((entry) => (
          <div key={entry.id}>
            {entry.command && (
              <div className="flex flex-wrap gap-1.5">
                <span className="text-sky-400">nexus:{entry.prompt}$</span>
                <span className="text-white">{entry.command}</span>
              </div>
            )}
            {entry.output && (
              <pre className="mt-0.5 whitespace-pre-wrap break-words text-slate-300">
                {entry.output}
              </pre>
            )}
          </div>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="flex shrink-0 items-center gap-2 border-t border-white/10 bg-[#0a0d12] px-4 py-2.5"
      >
        <span className="shrink-0 text-sky-400">nexus:{promptPath}$</span>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp' && history.length > 0) {
              e.preventDefault();
              const next = histCursor === -1 ? history.length - 1 : Math.max(0, histCursor - 1);
              setHistCursor(next);
              setInput(history[next]);
            } else if (e.key === 'ArrowDown' && histCursor !== -1) {
              e.preventDefault();
              const next = histCursor + 1;
              if (next >= history.length) {
                setHistCursor(-1);
                setInput('');
              } else {
                setHistCursor(next);
                setInput(history[next]);
              }
            }
          }}
          autoFocus
          aria-label="Terminal command input"
          placeholder="Enter command..."
          className="w-full bg-transparent text-white placeholder:text-slate-600 focus:outline-none"
        />
      </form>
    </div>
  );
}
