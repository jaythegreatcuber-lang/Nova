import { Download, FolderOpen, Pause, Play, Trash2 } from 'lucide-react';
import type { DownloadItem, FileNode } from '../../types/os';
import { createNode, formatBytes } from '../../utils/filesystem';

interface DownloadManagerAppProps {
  downloads: DownloadItem[];
  files: FileNode[];
  onChangeDownloads: (next: DownloadItem[]) => void;
  onChangeFiles: (next: FileNode[]) => void;
  onNotify: (title: string, body: string) => void;
}

const APK_KIT_ARTIFACTS: Record<string, string> = {
  manifest: 'See /android-native/AndroidManifest.xml in the project repository for HOME launcher, resizeableActivity, and NotificationListener declarations.',
  'kotlin-plugin': 'See /android-native/NexusLauncherPlugin.kt for PackageManager discovery, freeform ActivityOptions launch, SAF picker, and SM-T225 checks.',
  'notification-svc': 'See /android-native/NexusNotificationListener.kt for real Android NotificationListenerService integration.',
  'build-guide': 'See /android-native/README_ANDROID_BUILD.md for Capacitor APK compilation, SM-T225 Developer Options setup, and testing checklist.',
  'config-backup': JSON.stringify({ exportedAt: new Date().toISOString(), target: 'SM-T225', app: 'NEXUS OS' }, null, 2),
};

export function DownloadManagerApp({
  downloads,
  files,
  onChangeDownloads,
  onChangeFiles,
  onNotify,
}: DownloadManagerAppProps) {
  const triggerExport = (item: DownloadItem) => {
    const content = APK_KIT_ARTIFACTS[item.contentGenerator ?? 'build-guide'] ?? '';
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = item.name;
    a.click();
    URL.revokeObjectURL(url);

    const res = createNode(files, {
      parentId: 'downloads',
      name: item.name,
      type: 'file',
      content,
    });
    onChangeFiles(res.files);
    onNotify('Saved to Downloads', `Saved "${item.name}" to File Explorer.`);
  };

  return (
    <div className="flex h-full flex-col bg-white text-slate-900 dark:bg-[#191d24] dark:text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs dark:border-white/10 dark:bg-[#141820]">
        <span className="font-semibold tabular-nums">Downloads ({downloads.length})</span>
        <button
          type="button"
          onClick={() => onChangeDownloads(downloads.filter((d) => d.status !== 'completed'))}
          className="rounded-md px-2.5 py-1 text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-white/10"
        >
          Clear completed
        </button>
      </div>

      <div className="min-h-0 flex-1 divide-y divide-slate-200 overflow-y-auto p-4 dark:divide-white/8">
        {downloads.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center py-12 text-slate-500">
            <Download size={28} className="mb-2 opacity-35" />
            <p className="text-xs">No active downloads.</p>
          </div>
        ) : (
          downloads.map((d) => (
            <div key={d.id} className="py-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate font-medium">{d.name}</div>
                  <div className="text-[11px] text-slate-500 tabular-nums">
                    {d.category} · {formatBytes(d.sizeBytes)} · {d.status}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {d.status !== 'completed' ? (
                    <button
                      type="button"
                      aria-label={d.status === 'paused' ? `Resume ${d.name}` : `Pause ${d.name}`}
                      onClick={() =>
                        onChangeDownloads(
                          downloads.map((x) =>
                            x.id === d.id
                              ? { ...x, status: x.status === 'paused' ? 'completed' : 'paused', progress: x.status === 'paused' ? 100 : x.progress }
                              : x
                          )
                        )
                      }
                      className="rounded p-1.5 hover:bg-slate-100 dark:hover:bg-white/10"
                    >
                      {d.status === 'paused' ? <Play size={14} /> : <Pause size={14} />}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => triggerExport(d)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 font-medium hover:bg-slate-100 dark:border-white/15 dark:hover:bg-white/10"
                    >
                      <FolderOpen size={12} /> Save
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Remove ${d.name}`}
                    onClick={() => onChangeDownloads(downloads.filter((x) => x.id !== d.id))}
                    className="rounded p-1.5 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                <div
                  className="h-full nexus-accent-bg transition-all"
                  style={{ width: `${d.progress}%` }}
                />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
