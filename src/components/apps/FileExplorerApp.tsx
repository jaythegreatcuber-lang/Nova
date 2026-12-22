import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowUp,
  ChevronRight,
  Copy,
  FileArchive,
  FilePlus,
  FileText,
  Folder,
  FolderPlus,
  HardDrive,
  Home,
  Image as ImageIcon,
  Info,
  Pencil,
  Scissors,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AppId, FileNode, SafEntry } from '../../types/os';
import {
  createSafFolder,
  createSafTextFile,
  getSavedSafUri,
  listSafEntries,
  readSafFile,
  requestSafFolderAccess,
} from '../../utils/androidBridge';
import {
  computeFolderSize,
  copyNodes,
  createNode,
  formatBytes,
  getBreadcrumbTrail,
  getMimeType,
  listChildren,
  moveNodes,
  renameNode,
  searchFiles,
  sortFiles,
  trashNodes,
} from '../../utils/filesystem';
import { createZipFromNodes, extractZipIntoFolder, zipBytesToDataUrl } from '../../utils/zip';

interface FileExplorerAppProps {
  files: FileNode[];
  initialFolderId?: string;
  onChangeFiles: (next: FileNode[]) => void;
  onOpenApp: (appId: AppId, param?: string) => void;
  onNotify: (title: string, body: string) => void;
}

export function FileExplorerApp({
  files,
  initialFolderId,
  onChangeFiles,
  onOpenApp,
  onNotify,
}: FileExplorerAppProps) {
  const validInitial =
    initialFolderId && files.some((f) => f.id === initialFolderId && f.type === 'folder' && !f.trashed)
      ? initialFolderId
      : 'root';

  const [currentId, setCurrentId] = useState(validInitial);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [clipboard, setClipboard] = useState<{ mode: 'copy' | 'cut'; ids: string[] } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'date' | 'size' | 'type'>('name');
  const [sortAsc, setSortAsc] = useState(true);
  const [showInfo, setShowInfo] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [creating, setCreating] = useState<'folder' | 'file' | null>(null);
  const [createDraft, setCreateDraft] = useState('');
  const [sdStatus, setSdStatus] = useState<string | null>(null);
  const [safRoot, setSafRoot] = useState<{ uri: string; name: string } | null>(null);
  const [safStack, setSafStack] = useState<Array<{ uri: string; name: string }>>([]);
  const [safEntries, setSafEntries] = useState<SafEntry[]>([]);
  const [safActive, setSafActive] = useState(false);
  const lastCreatedRef = useRef<string | null>(null);
  const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});

  useEffect(() => {
    getSavedSafUri()
      .then((saved) => {
        if (saved) {
          setSafRoot(saved);
          setSdStatus(`Mounted: ${saved.name}`);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!lastCreatedRef.current) return;
    const el = rowRefs.current[lastCreatedRef.current];
    if (el) {
      el.scrollIntoView({ block: 'nearest' });
      lastCreatedRef.current = null;
    }
  }, [files]);

  const loadSafDirectory = async (uri: string, name: string, nextStack: Array<{ uri: string; name: string }>) => {
    const entries = await listSafEntries(uri);
    if (entries === null) {
      onNotify('Storage Access', 'Unable to read that SAF folder. Try re-mounting storage.');
      return;
    }
    setSafEntries(entries);
    setSafStack(nextStack);
    setSafActive(true);
    setSelectedIds([]);
    setSearchQuery('');
    setSdStatus(`Browsing: ${name}`);
  };

  const breadcrumbs = useMemo(() => getBreadcrumbTrail(files, currentId), [files, currentId]);

  const items = useMemo(() => {
    const base = searchQuery.trim() ? searchFiles(files, searchQuery) : listChildren(files, currentId);
    return sortFiles(base, sortBy, sortAsc);
  }, [files, currentId, searchQuery, sortBy, sortAsc]);

  const currentFolder = files.find((f) => f.id === currentId);
  const primarySelected = files.find((f) => f.id === selectedIds[0]);

  const handleOpenItem = (node: FileNode) => {
    if (node.type === 'folder') {
      setCurrentId(node.id);
      setSelectedIds([]);
      setSearchQuery('');
      return;
    }
    if (node.mimeType.startsWith('image/')) {
      onOpenApp('photos', node.id);
    } else if (node.name.toLowerCase().endsWith('.md')) {
      onOpenApp('texteditor', node.id);
    } else if (node.name.toLowerCase().endsWith('.zip')) {
      handleExtractZip(node);
    } else {
      onOpenApp('notepad', node.id);
    }
  };

  const handleCreateCommit = async () => {
    if (!creating) return;
    const trimmed = createDraft.trim();
    if (!trimmed) {
      setCreating(null);
      return;
    }
    const finalName = creating === 'file' && !trimmed.includes('.') ? `${trimmed}.txt` : trimmed;

    if (safActive && safStack.length > 0) {
      const parentUri = safStack[safStack.length - 1].uri;
      const created =
        creating === 'folder'
          ? await createSafFolder(parentUri, finalName)
          : await createSafTextFile(parentUri, finalName, '');
      if (created) {
        await loadSafDirectory(parentUri, safStack[safStack.length - 1].name, safStack);
        onNotify('SAF Storage', `Created "${created.name}" on device storage.`);
      } else {
        onNotify('SAF Error', `Could not create "${finalName}" in this SAF directory.`);
      }
      setCreating(null);
      setCreateDraft('');
      return;
    }

    const { files: next, created } = createNode(files, {
      parentId: currentId,
      name: finalName,
      type: creating,
      content: creating === 'file' ? '' : undefined,
    });
    lastCreatedRef.current = created.id;
    onChangeFiles(next);
    setSelectedIds([created.id]);
    setCreating(null);
    setCreateDraft('');
  };

  const handleRenameCommit = () => {
    if (!renamingId || !renameDraft.trim()) {
      setRenamingId(null);
      return;
    }
    onChangeFiles(renameNode(files, renamingId, renameDraft.trim()));
    setRenamingId(null);
  };

  const handlePaste = () => {
    if (!clipboard || clipboard.ids.length === 0) return;
    const next =
      clipboard.mode === 'copy'
        ? copyNodes(files, clipboard.ids, currentId)
        : moveNodes(files, clipboard.ids, currentId);
    onChangeFiles(next);
    if (clipboard.mode === 'cut') setClipboard(null);
    onNotify('File Explorer', `${clipboard.mode === 'copy' ? 'Copied' : 'Moved'} ${clipboard.ids.length} item(s).`);
  };

  const handleCompressZip = () => {
    if (selectedIds.length === 0) return;
    try {
      const zipBytes = createZipFromNodes(files, selectedIds);
      const baseName =
        selectedIds.length === 1 && primarySelected
          ? primarySelected.name.replace(/\.[^.]+$/, '')
          : 'Archive';
      const { files: next, created } = createNode(files, {
        parentId: currentId,
        name: `${baseName}.zip`,
        type: 'file',
        mimeType: 'application/zip',
        size: zipBytes.length,
        content: zipBytesToDataUrl(zipBytes),
      });
      onChangeFiles(next);
      setSelectedIds([created.id]);
      onNotify('ZIP created', `Created ${created.name} (${formatBytes(zipBytes.length)}).`);
    } catch {
      onNotify('ZIP error', 'Unable to compress the selected item(s).');
    }
  };

  const handleExtractZip = (zipNode: FileNode) => {
    try {
      const res = extractZipIntoFolder(files, zipNode, currentId);
      onChangeFiles(res.files);
      onNotify('ZIP extracted', `Extracted ${res.extractedCount} file(s) into "${res.folderName}".`);
    } catch {
      onNotify('ZIP error', `Could not extract "${zipNode.name}". Archive may be empty or corrupted.`);
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files ?? []);
    if (fileList.length === 0) return;
    fileList.forEach((f) => {
      const reader = new FileReader();
      reader.onload = () => {
        const res = createNode(files, {
          parentId: currentId,
          name: f.name,
          type: 'file',
          mimeType: f.type || getMimeType(f.name),
          size: f.size,
          content: typeof reader.result === 'string' ? reader.result : '',
        });
        onChangeFiles(res.files);
      };
      if (f.type.startsWith('text/') || f.name.match(/\.(txt|md|json|csv|xml|kt|js|ts|html|css)$/i)) {
        reader.readAsText(f);
      } else {
        reader.readAsDataURL(f);
      }
    });
    e.target.value = '';
  };

  const toggleSelect = (id: string, multi: boolean) => {
    if (multi) {
      setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    } else {
      setSelectedIds([id]);
    }
  };

  const sidebarFolders = [
    { id: 'root', label: 'Internal Storage', icon: HardDrive },
    { id: 'docs', label: 'Documents', icon: Folder },
    { id: 'pics', label: 'Pictures', icon: ImageIcon },
    { id: 'downloads', label: 'Download', icon: Folder },
    { id: 'android-kit', label: 'Android-APK-Kit', icon: Archive },
  ];

  return (
    <div className="flex h-full flex-col bg-white text-slate-900 dark:bg-[#191d24] dark:text-slate-100">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/10 dark:bg-[#141820]">
        <button
          type="button"
          onClick={() => {
            setCreating('folder');
            setCreateDraft('New Folder');
          }}
          className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium hover:bg-slate-200/80 dark:hover:bg-white/10"
        >
          <FolderPlus size={14} /> New folder
        </button>
        <button
          type="button"
          onClick={() => {
            setCreating('file');
            setCreateDraft('Note.txt');
          }}
          className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium hover:bg-slate-200/80 dark:hover:bg-white/10"
        >
          <FilePlus size={14} /> New file
        </button>
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium hover:bg-slate-200/80 dark:hover:bg-white/10">
          <Upload size={14} /> Import
          <input type="file" multiple onChange={handleImportFile} className="hidden" />
        </label>

        <div className="mx-1 h-4 w-px bg-slate-300 dark:bg-white/15" />

        <button
          type="button"
          disabled={selectedIds.length === 0}
          onClick={() => setClipboard({ mode: 'copy', ids: selectedIds })}
          aria-label="Copy selected"
          className="rounded-md p-1.5 hover:bg-slate-200/80 disabled:opacity-35 dark:hover:bg-white/10"
        >
          <Copy size={14} />
        </button>
        <button
          type="button"
          disabled={selectedIds.length === 0}
          onClick={() => setClipboard({ mode: 'cut', ids: selectedIds })}
          aria-label="Cut selected"
          className="rounded-md p-1.5 hover:bg-slate-200/80 disabled:opacity-35 dark:hover:bg-white/10"
        >
          <Scissors size={14} />
        </button>
        <button
          type="button"
          disabled={!clipboard}
          onClick={handlePaste}
          className="rounded-md px-2 py-1.5 text-xs font-medium hover:bg-slate-200/80 disabled:opacity-35 dark:hover:bg-white/10"
        >
          Paste
        </button>
        <button
          type="button"
          disabled={!primarySelected || primarySelected.isSystem}
          onClick={() => {
            if (!primarySelected) return;
            setRenamingId(primarySelected.id);
            setRenameDraft(primarySelected.name);
          }}
          aria-label="Rename selected"
          className="rounded-md p-1.5 hover:bg-slate-200/80 disabled:opacity-35 dark:hover:bg-white/10"
        >
          <Pencil size={14} />
        </button>
        <button
          type="button"
          disabled={selectedIds.length === 0}
          onClick={handleCompressZip}
          title="Compress to ZIP"
          className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium hover:bg-slate-200/80 disabled:opacity-35 dark:hover:bg-white/10"
        >
          <FileArchive size={14} /> ZIP
        </button>
        <button
          type="button"
          disabled={selectedIds.length === 0}
          onClick={() => {
            onChangeFiles(trashNodes(files, selectedIds));
            setSelectedIds([]);
          }}
          aria-label="Move to Recycle Bin"
          className="rounded-md p-1.5 text-rose-600 hover:bg-rose-500/10 disabled:opacity-35 dark:text-rose-400"
        >
          <Trash2 size={14} />
        </button>

        <div className="ml-auto flex items-center gap-1.5">
          <select
            value={sortBy}
            onChange={(e) => {
              const v = e.target.value as 'name' | 'date' | 'size' | 'type';
              if (v === sortBy) setSortAsc(!sortAsc);
              else setSortBy(v);
            }}
            aria-label="Sort files"
            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs dark:border-white/15 dark:bg-black/30"
          >
            <option value="name">Sort: Name</option>
            <option value="date">Sort: Date</option>
            <option value="size">Sort: Size</option>
            <option value="type">Sort: Type</option>
          </select>
          <button
            type="button"
            onClick={() => setShowInfo((v) => !v)}
            aria-label="Toggle info pane"
            className={`rounded-md p-1.5 ${showInfo ? 'nexus-accent-soft-bg nexus-accent-text' : 'hover:bg-slate-200/80 dark:hover:bg-white/10'}`}
          >
            <Info size={14} />
          </button>
        </div>
      </div>

      {/* Address & Search Bar */}
      <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-1.5 dark:border-white/10">
        <button
          type="button"
          disabled={safActive ? safStack.length <= 1 : !currentFolder?.parentId}
          aria-label="Up one folder"
          onClick={() => {
            if (safActive && safStack.length > 1) {
              const nextStack = safStack.slice(0, -1);
              const target = nextStack[nextStack.length - 1];
              loadSafDirectory(target.uri, target.name, nextStack).catch(() => {});
            } else if (currentFolder?.parentId) {
              setCurrentId(currentFolder.parentId);
            }
          }}
          className="rounded p-1 hover:bg-slate-200/70 disabled:opacity-30 dark:hover:bg-white/10"
        >
          <ArrowUp size={14} />
        </button>
        <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs dark:border-white/10 dark:bg-black/25">
          <Home size={12} className="shrink-0 text-slate-400" />
          {safActive
            ? safStack.map((b, i) => (
                <React.Fragment key={b.uri}>
                  {i > 0 && <ChevronRight size={12} className="shrink-0 text-slate-400" />}
                  <button
                    type="button"
                    onClick={() => {
                      const nextStack = safStack.slice(0, i + 1);
                      loadSafDirectory(b.uri, b.name, nextStack).catch(() => {});
                    }}
                    className="shrink-0 whitespace-nowrap rounded px-1 hover:bg-slate-200/70 dark:hover:bg-white/10"
                  >
                    {b.name}
                  </button>
                </React.Fragment>
              ))
            : breadcrumbs.map((b, i) => (
                <React.Fragment key={b.id}>
                  {i > 0 && <ChevronRight size={12} className="shrink-0 text-slate-400" />}
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentId(b.id);
                      setSearchQuery('');
                    }}
                    className="shrink-0 whitespace-nowrap rounded px-1 hover:bg-slate-200/70 dark:hover:bg-white/10"
                  >
                    {b.name}
                  </button>
                </React.Fragment>
              ))}
        </div>
        <div className="flex w-44 items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 dark:border-white/10 dark:bg-black/25">
          <Search size={13} className="text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search files"
            aria-label="Search files"
            className="w-full bg-transparent text-xs focus:outline-none"
          />
        </div>
      </div>

      {/* Inline Create Bar */}
      {creating && (
        <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-100/80 px-3 py-2 dark:border-white/10 dark:bg-white/5">
          <span className="text-xs font-medium">
            New {creating === 'folder' ? 'folder' : 'file'}:
          </span>
          <input
            autoFocus
            type="text"
            value={createDraft}
            onChange={(e) => setCreateDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCreateCommit();
              if (e.key === 'Escape') setCreating(null);
            }}
            className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs dark:border-white/20 dark:bg-black/40"
          />
          <button
            type="button"
            onClick={handleCreateCommit}
            className="nexus-accent-bg rounded-md px-3 py-1 text-xs font-medium text-white"
          >
            Create
          </button>
          <button
            type="button"
            onClick={() => setCreating(null)}
            className="rounded-md px-2 py-1 text-xs text-slate-600 dark:text-slate-300"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Main Split */}
      <div className="flex min-h-0 flex-1">
        {/* Sidebar */}
        <aside className="hidden w-48 shrink-0 flex-col border-r border-slate-200 bg-slate-50/70 p-2 md:flex dark:border-white/10 dark:bg-[#141820]/60">
          {sidebarFolders.map((s) => {
            const Icon = s.icon;
            const active = !safActive && currentId === s.id && !searchQuery;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setSafActive(false);
                  setCurrentId(s.id);
                  setSearchQuery('');
                  setSelectedIds([]);
                }}
                className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                  active
                    ? 'nexus-accent-soft-bg nexus-accent-text'
                    : 'text-slate-700 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-white/8'
                }`}
              >
                <Icon size={14} />
                <span className="truncate">{s.label}</span>
              </button>
            );
          })}

          <div className="mt-auto space-y-1 border-t border-slate-200 pt-2 dark:border-white/10">
            {safRoot && (
              <button
                type="button"
                onClick={() => loadSafDirectory(safRoot.uri, safRoot.name, [safRoot]).catch(() => {})}
                className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                  safActive
                    ? 'nexus-accent-soft-bg nexus-accent-text'
                    : 'text-slate-700 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-white/8'
                }`}
              >
                <HardDrive size={14} />
                <span className="truncate">{safRoot.name}</span>
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                const res = await requestSafFolderAccess();
                setSdStatus(res.message);
                onNotify('Storage Access', res.message);
                if (res.granted && res.uri) {
                  const root = { uri: res.uri, name: res.folderName ?? 'SAF Storage' };
                  setSafRoot(root);
                  await loadSafDirectory(root.uri, root.name, [root]);
                }
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-white/8"
            >
              <HardDrive size={14} />
              <span className="truncate">Mount SD / SAF</span>
            </button>
            {sdStatus && (
              <p className="mt-1 px-2 text-[10px] leading-snug text-slate-500">{sdStatus}</p>
            )}
          </div>
        </aside>

        {/* File Table */}
        <div
          className="min-w-0 flex-1 overflow-y-auto p-3"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedIds([]);
          }}
        >
          {safActive ? (
            safEntries.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center py-12 text-center text-slate-500">
                <Folder size={28} className="mb-2 opacity-40" />
                <div className="text-xs font-medium">This SAF folder is empty.</div>
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500 dark:border-white/10 dark:text-slate-400">
                    <th className="py-1.5 pl-2">Name</th>
                    <th className="hidden py-1.5 sm:table-cell">Date modified</th>
                    <th className="hidden py-1.5 md:table-cell">Type</th>
                    <th className="py-1.5 pr-2 text-right">Size</th>
                  </tr>
                </thead>
                <tbody>
                  {safEntries.map((entry) => (
                    <tr
                      key={entry.uri}
                      onClick={async () => {
                        if (entry.isDirectory) {
                          await loadSafDirectory(entry.uri, entry.name, [...safStack, { uri: entry.uri, name: entry.name }]);
                        } else if (entry.mimeType.startsWith('text/') || entry.name.match(/\.(txt|md|json|csv|xml|log)$/i)) {
                          const data = await readSafFile(entry.uri);
                          if (data) {
                            const { files: next, created } = createNode(files, {
                              parentId: 'docs',
                              name: data.name,
                              type: 'file',
                              mimeType: data.mimeType || 'text/plain',
                              content: data.content,
                            });
                            onChangeFiles(next);
                            onOpenApp('notepad', created.id);
                          }
                        } else {
                          onNotify('SAF File', `Selected "${entry.name}" (${formatBytes(entry.size)}).`);
                        }
                      }}
                      className="cursor-pointer rounded-md hover:bg-slate-100 dark:hover:bg-white/6"
                    >
                      <td className="py-2 pl-2">
                        <div className="flex items-center gap-2">
                          {entry.isDirectory ? (
                            <Folder size={16} className="shrink-0 text-amber-500" fill="currentColor" />
                          ) : (
                            <FileText size={16} className="shrink-0 text-slate-500" />
                          )}
                          <span className="truncate font-medium">{entry.name}</span>
                        </div>
                      </td>
                      <td className="hidden py-2 text-slate-500 tabular-nums sm:table-cell">
                        {entry.lastModified ? new Date(entry.lastModified).toLocaleDateString() : '—'}
                      </td>
                      <td className="hidden py-2 text-slate-500 md:table-cell">
                        {entry.isDirectory ? 'Folder' : entry.mimeType}
                      </td>
                      <td className="py-2 pr-2 text-right font-mono tabular-nums text-slate-500">
                        {entry.isDirectory ? '—' : formatBytes(entry.size)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          ) : items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center text-slate-500">
              <Folder size={28} className="mb-2 opacity-40" />
              <div className="text-xs font-medium">
                {searchQuery ? 'No matching files found.' : 'This folder is empty.'}
              </div>
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-medium text-slate-500 dark:border-white/10 dark:text-slate-400">
                  <th className="py-1.5 pl-2">Name</th>
                  <th className="hidden py-1.5 sm:table-cell">Date modified</th>
                  <th className="hidden py-1.5 md:table-cell">Type</th>
                  <th className="py-1.5 pr-2 text-right">Size</th>
                </tr>
              </thead>
              <tbody>
                {items.map((node) => {
                  const selected = selectedIds.includes(node.id);
                  const isZip = node.name.toLowerCase().endsWith('.zip');
                  return (
                    <tr
                      key={node.id}
                      ref={(el) => {
                        rowRefs.current[node.id] = el;
                      }}
                      onClick={(e) => toggleSelect(node.id, e.ctrlKey || e.metaKey || e.shiftKey)}
                      onDoubleClick={() => handleOpenItem(node)}
                      className={`cursor-default rounded-md transition-colors ${
                        selected
                          ? 'nexus-accent-soft-bg'
                          : 'hover:bg-slate-100 dark:hover:bg-white/6'
                      }`}
                    >
                      <td className="py-2 pl-2">
                        <div className="flex items-center gap-2">
                          {node.type === 'folder' ? (
                            <Folder size={16} className="shrink-0 text-amber-500" fill="currentColor" />
                          ) : node.mimeType.startsWith('image/') ? (
                            <ImageIcon size={16} className="shrink-0 text-sky-500" />
                          ) : isZip ? (
                            <FileArchive size={16} className="shrink-0 text-violet-500" />
                          ) : (
                            <FileText size={16} className="shrink-0 text-slate-500" />
                          )}
                          {renamingId === node.id ? (
                            <input
                              autoFocus
                              type="text"
                              value={renameDraft}
                              onChange={(e) => setRenameDraft(e.target.value)}
                              onBlur={handleRenameCommit}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleRenameCommit();
                                if (e.key === 'Escape') setRenamingId(null);
                              }}
                              className="rounded border border-[var(--nexus-accent)] bg-white px-1.5 py-0.5 text-xs dark:bg-black/40"
                            />
                          ) : (
                            <span className="truncate font-medium">{node.name}</span>
                          )}
                        </div>
                      </td>
                      <td className="hidden py-2 text-slate-500 tabular-nums sm:table-cell">
                        {new Date(node.updatedAt).toLocaleDateString()}
                      </td>
                      <td className="hidden py-2 text-slate-500 md:table-cell">
                        {node.type === 'folder' ? 'Folder' : node.mimeType}
                      </td>
                      <td className="py-2 pr-2 text-right font-mono tabular-nums text-slate-500">
                        {node.type === 'folder'
                          ? formatBytes(computeFolderSize(files, node.id))
                          : formatBytes(node.size)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Details Pane */}
        {showInfo && (
          <aside className="hidden w-56 shrink-0 border-l border-slate-200 bg-slate-50/70 p-4 text-xs lg:block dark:border-white/10 dark:bg-[#141820]/60">
            <h3 className="mb-3 font-semibold">Details</h3>
            {primarySelected ? (
              <div className="space-y-2">
                <div className="font-medium break-words">{primarySelected.name}</div>
                <div className="text-slate-500">
                  Type: {primarySelected.type === 'folder' ? 'Folder' : primarySelected.mimeType}
                </div>
                <div className="text-slate-500 tabular-nums">
                  Size:{' '}
                  {formatBytes(
                    primarySelected.type === 'folder'
                      ? computeFolderSize(files, primarySelected.id)
                      : primarySelected.size
                  )}
                </div>
                <div className="text-slate-500">
                  Volume: {primarySelected.storageVolume ?? 'internal'}
                </div>
                {primarySelected.name.toLowerCase().endsWith('.zip') && (
                  <button
                    type="button"
                    onClick={() => handleExtractZip(primarySelected)}
                    className="mt-2 w-full nexus-accent-bg rounded-lg py-1.5 font-medium text-white"
                  >
                    Extract archive
                  </button>
                )}
              </div>
            ) : (
              <div className="text-slate-500">
                {items.length} item(s) in {currentFolder?.name}.
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Status Bar */}
      <div className="flex h-7 shrink-0 items-center justify-between border-t border-slate-200 bg-slate-50 px-3 text-[11px] text-slate-500 dark:border-white/10 dark:bg-[#141820]">
        <span className="tabular-nums">
          {safActive ? safEntries.length : items.length} items{' '}
          {!safActive && selectedIds.length > 0 ? `· ${selectedIds.length} selected` : ''}
        </span>
        {clipboard && (
          <span>
            Clipboard: {clipboard.ids.length} ({clipboard.mode})
          </span>
        )}
      </div>
    </div>
  );
}
