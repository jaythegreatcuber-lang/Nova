import { RotateCcw, Trash2 } from 'lucide-react';
import type { FileNode } from '../../types/os';
import {
  deleteNodesPermanently,
  emptyTrash,
  formatBytes,
  listTrashed,
  restoreNodes,
} from '../../utils/filesystem';

interface RecycleBinAppProps {
  files: FileNode[];
  onChangeFiles: (next: FileNode[]) => void;
  onNotify: (title: string, body: string) => void;
}

export function RecycleBinApp({ files, onChangeFiles, onNotify }: RecycleBinAppProps) {
  const trashed = listTrashed(files);

  return (
    <div className="flex h-full flex-col bg-white text-slate-900 dark:bg-[#191d24] dark:text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs dark:border-white/10 dark:bg-[#141820]">
        <span className="font-medium tabular-nums">{trashed.length} item(s) in Recycle Bin</span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={trashed.length === 0}
            onClick={() => {
              onChangeFiles(restoreNodes(files, trashed.map((t) => t.id)));
              onNotify('Recycle Bin', 'Restored all deleted items.');
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1 font-medium disabled:opacity-40 dark:border-white/15"
          >
            <RotateCcw size={13} /> Restore all
          </button>
          <button
            type="button"
            disabled={trashed.length === 0}
            onClick={() => {
              onChangeFiles(emptyTrash(files));
              onNotify('Recycle Bin', 'Permanently emptied Recycle Bin.');
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-rose-600 px-3 py-1 font-medium text-white disabled:opacity-40"
          >
            <Trash2 size={13} /> Empty Bin
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {trashed.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center py-12 text-center text-slate-500">
            <Trash2 size={32} className="mb-2 opacity-35" />
            <p className="text-sm font-medium">Recycle Bin is empty</p>
            <p className="mt-1 text-xs">Deleted files from File Explorer appear here.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-white/8">
            {trashed.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 py-3 text-xs">
                <div className="min-w-0">
                  <div className="truncate font-medium">{item.name}</div>
                  <div className="text-slate-500 tabular-nums">
                    {item.type === 'folder' ? 'Folder' : formatBytes(item.size)} · Deleted{' '}
                    {new Date(item.updatedAt).toLocaleDateString()}
                  </div>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onChangeFiles(restoreNodes(files, [item.id]))}
                    className="rounded-md border border-slate-300 px-2.5 py-1 font-medium hover:bg-slate-100 dark:border-white/15 dark:hover:bg-white/10"
                  >
                    Restore
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeFiles(deleteNodesPermanently(files, [item.id]))}
                    className="rounded-md px-2.5 py-1 font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-400"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
