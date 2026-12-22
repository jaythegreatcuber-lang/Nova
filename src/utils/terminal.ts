import { APP_LIST } from '../constants/apps';
import type { AppId, FileNode, ThemeMode } from '../types/os';
import { evaluateExpression, formatCalcNumber } from './calculator';
import {
  computeUsedStorage,
  copyNodes,
  createNode,
  formatBytes,
  getPathString,
  listChildren,
  moveNodes,
  resolvePath,
  trashNodes,
} from './filesystem';

export interface TerminalContext {
  cwdId: string;
  files: FileNode[];
  userName: string;
  theme: ThemeMode;
  openWindowsCount: number;
  estimatedRamUsedMb: number;
  history: string[];
}

export interface TerminalResult {
  output: string;
  nextCwdId?: string;
  nextFiles?: FileNode[];
  clear?: boolean;
  openAppId?: AppId;
  setTheme?: ThemeMode;
}

export function runTerminalCommand(rawInput: string, ctx: TerminalContext): TerminalResult {
  const line = rawInput.trim();
  if (!line) return { output: '' };

  // Handle simple redirection: echo text > file.txt
  const redirectMatch = line.match(/^echo\s+(.*?)\s*>\s*(.+)$/i);
  if (redirectMatch) {
    const content = redirectMatch[1].replace(/^["']|["']$/g, '');
    const targetName = redirectMatch[2].trim();
    const { files } = createNode(ctx.files, {
      parentId: ctx.cwdId,
      name: targetName,
      type: 'file',
      content,
    });
    return {
      output: `Saved ${targetName} (${content.length} bytes).`,
      nextFiles: files,
    };
  }

  const parts = line.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) ?? [];
  const cmd = (parts[0] ?? '').toLowerCase();
  const args = parts.slice(1).map((a) => a.replace(/^["']|["']$/g, ''));

  switch (cmd) {
    case 'help':
      return {
        output: [
          'NEXUS OS Shell — Available commands:',
          '  help                 Show this command reference',
          '  ls | dir [path]      List directory contents',
          '  cd <path>            Change working directory',
          '  pwd                  Print current directory path',
          '  mkdir <name>         Create a new folder',
          '  touch <name>         Create a new empty text file',
          '  cat <file>           Read a text file',
          '  echo <text> [> file] Print text or write to a file',
          '  cp <src> <destDir>   Copy file/folder',
          '  mv <src> <destDir>   Move file/folder',
          '  rm <name>            Move file/folder to Recycle Bin',
          '  open <app>           Launch a system app (e.g. open calculator)',
          '  apps                 List all built-in system apps',
          '  calc <expression>    Evaluate a math expression',
          '  theme <dark|light>   Switch desktop appearance theme',
          '  sysinfo | neofetch   Display device & launcher summary',
          '  whoami               Show current local profile name',
          '  date                 Show current local date and time',
          '  history              Show recent command history',
          '  clear | cls          Clear terminal output',
        ].join('\n'),
      };

    case 'clear':
    case 'cls':
      return { output: '', clear: true };

    case 'pwd':
      return { output: getPathString(ctx.files, ctx.cwdId) };

    case 'whoami':
      return { output: ctx.userName };

    case 'date':
      return { output: new Date().toString() };

    case 'uname':
      return { output: 'NEXUS OS 1.0 (Android Desktop Launcher · SM-T225 Profile)' };

    case 'echo':
      return { output: args.join(' ') };

    case 'history':
      return {
        output: ctx.history.length
          ? ctx.history.map((h, i) => `${String(i + 1).padStart(3, ' ')}  ${h}`).join('\n')
          : 'No command history yet.',
      };

    case 'ls':
    case 'dir': {
      const target = args[0] ? resolvePath(ctx.files, ctx.cwdId, args[0]) : ctx.files.find((f) => f.id === ctx.cwdId) ?? null;
      if (!target || target.type !== 'folder') {
        return { output: `ls: directory not found: ${args[0] ?? ''}` };
      }
      const children = listChildren(ctx.files, target.id);
      if (children.length === 0) return { output: '(empty folder)' };
      return {
        output: children
          .sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'folder' ? -1 : 1))
          .map((c) => {
            const kind = c.type === 'folder' ? '<DIR>   ' : formatBytes(c.size).padEnd(8, ' ');
            return `${kind}  ${c.name}`;
          })
          .join('\n'),
      };
    }

    case 'cd': {
      const dest = resolvePath(ctx.files, ctx.cwdId, args[0] ?? '/');
      if (!dest || dest.type !== 'folder') {
        return { output: `cd: no such directory: ${args[0] ?? '/'}` };
      }
      return { output: '', nextCwdId: dest.id };
    }

    case 'mkdir': {
      if (!args[0]) return { output: 'mkdir: missing folder name' };
      const { files, created } = createNode(ctx.files, {
        parentId: ctx.cwdId,
        name: args[0],
        type: 'folder',
      });
      return { output: `Created folder: ${created.name}`, nextFiles: files };
    }

    case 'touch': {
      if (!args[0]) return { output: 'touch: missing file name' };
      const { files, created } = createNode(ctx.files, {
        parentId: ctx.cwdId,
        name: args[0],
        type: 'file',
        content: '',
      });
      return { output: `Created file: ${created.name}`, nextFiles: files };
    }

    case 'cat': {
      if (!args[0]) return { output: 'cat: missing file name' };
      const target = resolvePath(ctx.files, ctx.cwdId, args[0]);
      if (!target || target.type !== 'file') {
        return { output: `cat: file not found: ${args[0]}` };
      }
      if (target.content?.startsWith('data:') || target.mimeType.startsWith('image/')) {
        return { output: `[Binary file: ${target.name} · ${target.mimeType} · ${formatBytes(target.size)}]` };
      }
      return { output: target.content ?? '(empty file)' };
    }

    case 'rm': {
      if (!args[0]) return { output: 'rm: missing file or folder name' };
      const target = resolvePath(ctx.files, ctx.cwdId, args[0]);
      if (!target || target.isSystem) {
        return { output: `rm: cannot remove: ${args[0]}` };
      }
      return {
        output: `Moved "${target.name}" to Recycle Bin.`,
        nextFiles: trashNodes(ctx.files, [target.id]),
      };
    }

    case 'cp': {
      if (args.length < 2) return { output: 'Usage: cp <source> <destination-folder>' };
      const src = resolvePath(ctx.files, ctx.cwdId, args[0]);
      const dst = resolvePath(ctx.files, ctx.cwdId, args[1]);
      if (!src || !dst || dst.type !== 'folder') {
        return { output: 'cp: invalid source or destination folder' };
      }
      return {
        output: `Copied "${src.name}" to "${dst.name}".`,
        nextFiles: copyNodes(ctx.files, [src.id], dst.id),
      };
    }

    case 'mv': {
      if (args.length < 2) return { output: 'Usage: mv <source> <destination-folder>' };
      const src = resolvePath(ctx.files, ctx.cwdId, args[0]);
      const dst = resolvePath(ctx.files, ctx.cwdId, args[1]);
      if (!src || src.isSystem || !dst || dst.type !== 'folder') {
        return { output: 'mv: invalid source or destination folder' };
      }
      return {
        output: `Moved "${src.name}" to "${dst.name}".`,
        nextFiles: moveNodes(ctx.files, [src.id], dst.id),
      };
    }

    case 'apps':
      return {
        output: APP_LIST.map((a) => `${a.id.padEnd(14, ' ')} ${a.title} (${a.category})`).join('\n'),
      };

    case 'open': {
      const q = (args[0] ?? '').toLowerCase();
      const match = APP_LIST.find(
        (a) => a.id === q || a.title.toLowerCase() === q || a.shortTitle.toLowerCase() === q
      );
      if (!match) return { output: `open: app not found "${args[0] ?? ''}". Run "apps" to list available apps.` };
      return { output: `Opening ${match.title}...`, openAppId: match.id };
    }

    case 'calc': {
      const expr = args.join(' ');
      if (!expr) return { output: 'Usage: calc <expression>' };
      try {
        return { output: formatCalcNumber(evaluateExpression(expr)) };
      } catch (err) {
        return { output: `calc error: ${err instanceof Error ? err.message : 'Invalid expression'}` };
      }
    }

    case 'theme': {
      const next = args[0]?.toLowerCase();
      if (next !== 'dark' && next !== 'light') {
        return { output: `Current theme: ${ctx.theme}. Usage: theme dark | theme light` };
      }
      return { output: `Switched theme to ${next}.`, setTheme: next };
    }

    case 'sysinfo':
    case 'neofetch': {
      const used = formatBytes(computeUsedStorage(ctx.files));
      return {
        output: [
          'NEXUS OS Desktop Launcher',
          '--------------------------------------',
          `User:         ${ctx.userName}`,
          'Target:       Galaxy Tab A7 Lite (SM-T225)',
          'RAM Budget:   3 GB physical (optimized mode)',
          `Shell Memory: ~${ctx.estimatedRamUsedMb} MB across ${ctx.openWindowsCount} window(s)`,
          `VFS Storage:  ${used} used (64 GB device profile)`,
          `Theme:        ${ctx.theme}`,
          `Apps Loaded:  ${APP_LIST.length} system applications`,
        ].join('\n'),
      };
    }

    default:
      return { output: `Command not found: "${cmd}". Type "help" for available commands.` };
  }
}
