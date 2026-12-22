import {
  FolderPlus,
  Image as ImageIcon,
  Monitor,
  Palette,
  RefreshCw,
  Terminal,
  Trash2,
  Activity,
  ExternalLink,
  Pin,
  PlusSquare,
  SortAsc,
} from 'lucide-react';
import type { ContextMenuState } from '../types/os';

interface ContextMenuProps {
  menu: ContextMenuState;
  onClose: () => void;
  onAction: (action: string, targetId?: string) => void;
}

export function ContextMenu({ menu, onClose, onAction }: ContextMenuProps) {
  const left = Math.min(menu.x, window.innerWidth - 220);
  const top = Math.min(menu.y, window.innerHeight - 320);

  const run = (action: string) => {
    onAction(action, menu.targetId);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[9200]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div
        role="menu"
        style={{ left: `${Math.max(8, left)}px`, top: `${Math.max(8, top)}px` }}
        className="nexus-glass-strong animate-nexus-win fixed w-52 rounded-xl border border-slate-300/70 p-1.5 text-xs shadow-2xl dark:border-white/15"
      >
        {menu.targetType === 'desktop' ? (
          <>
            <MenuItem icon={RefreshCw} label="Refresh desktop" onClick={() => run('refresh')} />
            <MenuItem icon={SortAsc} label="Sort icons by name" onClick={() => run('sort')} />
            <MenuItem icon={FolderPlus} label="New folder" onClick={() => run('new-folder')} />
            <MenuItem icon={PlusSquare} label="Add app shortcut" onClick={() => run('add-shortcut')} />
            <div className="my-1 h-px bg-slate-200 dark:bg-white/10" />
            <MenuItem icon={Palette} label="Personalize" onClick={() => run('personalize')} />
            <MenuItem icon={ImageIcon} label="Next wallpaper" onClick={() => run('next-wallpaper')} />
            <MenuItem icon={Monitor} label="Display settings" onClick={() => run('display')} />
            <div className="my-1 h-px bg-slate-200 dark:bg-white/10" />
            <MenuItem icon={Terminal} label="Open in Terminal" onClick={() => run('terminal')} />
            <MenuItem icon={Activity} label="Task Manager" onClick={() => run('taskmanager')} />
          </>
        ) : (
          <>
            <MenuItem icon={ExternalLink} label="Open" onClick={() => run('open-item')} />
            <MenuItem icon={Pin} label="Pin to taskbar" onClick={() => run('pin-item')} />
            <MenuItem icon={Trash2} label="Remove shortcut" onClick={() => run('remove-item')} />
          </>
        )}
      </div>
    </div>
  );
}

function MenuItem({
  icon: Icon,
  label,
  onClick,
}: {
  icon: React.ComponentType<{ size?: number; className?: string }>;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-slate-800 transition-colors hover:bg-black/7 dark:text-slate-100 dark:hover:bg-white/10"
    >
      <Icon size={14} className="text-slate-500 dark:text-slate-400" />
      <span>{label}</span>
    </button>
  );
}
