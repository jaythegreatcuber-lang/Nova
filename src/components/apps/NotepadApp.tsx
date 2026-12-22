import { useState } from 'react';
import { Download, Plus, Save, Search, WrapText, X } from 'lucide-react';
import type { FileNode } from '../../types/os';
import { createNode } from '../../utils/filesystem';

interface TabItem {
  id: string;
  fileId?: string;
  title: string;
  content: string;
  dirty: boolean;
}

interface NotepadAppProps {
  files: FileNode[];
  initialFileId?: string;
  onChangeFiles: (next: FileNode[]) => void;
  onNotify: (title: string, body: string) => void;
}

export function NotepadApp({ files, initialFileId, onChangeFiles, onNotify }: NotepadAppProps) {
  const initialFile = initialFileId ? files.find((f) => f.id === initialFileId && !f.trashed) : undefined;

  const [tabs, setTabs] = useState<TabItem[]>([
    initialFile
      ? {
          id: `tab-${initialFile.id}`,
          fileId: initialFile.id,
          title: initialFile.name,
          content: initialFile.content ?? '',
          dirty: false,
        }
      : {
          id: 'tab-untitled',
          title: 'Untitled.txt',
          content: '',
          dirty: false,
        },
  ]);
  const [activeTabId, setActiveTabId] = useState(tabs[0].id);
  const [wordWrap, setWordWrap] = useState(true);
  const [fontSize, setFontSize] = useState(14);
  const [showFind, setShowFind] = useState(false);
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];

  const updateActiveContent = (content: string) => {
    setTabs((prev) =>
      prev.map((t) => (t.id === activeTab.id ? { ...t, content, dirty: true } : t))
    );
  };

  const addTab = () => {
    const id = `tab-${Date.now()}`;
    setTabs((prev) => [...prev, { id, title: 'Untitled.txt', content: '', dirty: false }]);
    setActiveTabId(id);
  };

  const closeTab = (id: string) => {
    if (tabs.length === 1) {
      setTabs([{ id: `tab-${Date.now()}`, title: 'Untitled.txt', content: '', dirty: false }]);
      return;
    }
    const next = tabs.filter((t) => t.id !== id);
    setTabs(next);
    if (activeTabId === id) setActiveTabId(next[0].id);
  };

  const saveTab = () => {
    if (activeTab.fileId) {
      const updated = files.map((f) =>
        f.id === activeTab.fileId
          ? {
              ...f,
              content: activeTab.content,
              size: new TextEncoder().encode(activeTab.content).length,
              updatedAt: Date.now(),
            }
          : f
      );
      onChangeFiles(updated);
      setTabs((prev) =>
        prev.map((t) => (t.id === activeTab.id ? { ...t, dirty: false } : t))
      );
      onNotify('Saved', `Saved changes to ${activeTab.title}.`);
    } else {
      const { files: nextFiles, created } = createNode(files, {
        parentId: 'docs',
        name: activeTab.title || 'Note.txt',
        type: 'file',
        content: activeTab.content,
      });
      onChangeFiles(nextFiles);
      setTabs((prev) =>
        prev.map((t) =>
          t.id === activeTab.id ? { ...t, fileId: created.id, title: created.name, dirty: false } : t
        )
      );
      onNotify('Saved to Documents', `Created ${created.name}.`);
    }
  };

  const downloadTab = () => {
    const blob = new Blob([activeTab.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeTab.title;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleReplaceAll = () => {
    if (!findText) return;
    updateActiveContent(activeTab.content.split(findText).join(replaceText));
  };

  const words = activeTab.content.trim() ? activeTab.content.trim().split(/\s+/).length : 0;

  return (
    <div className="flex h-full flex-col bg-white text-slate-900 dark:bg-[#1a1e25] dark:text-slate-100">
      {/* Tab Bar */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 bg-slate-100 px-2 pt-1.5 dark:border-white/10 dark:bg-[#141820]">
        {tabs.map((t) => (
          <div
            key={t.id}
            onClick={() => setActiveTabId(t.id)}
            className={`flex max-w-[180px] shrink-0 cursor-pointer items-center gap-2 rounded-t-lg px-3 py-1.5 text-xs ${
              t.id === activeTab.id
                ? 'bg-white font-medium text-slate-900 dark:bg-[#1a1e25] dark:text-white'
                : 'text-slate-600 hover:bg-white/50 dark:text-slate-400 dark:hover:bg-white/5'
            }`}
          >
            <span className="truncate">
              {t.title}
              {t.dirty ? ' •' : ''}
            </span>
            <button
              type="button"
              aria-label={`Close tab ${t.title}`}
              onClick={(e) => {
                e.stopPropagation();
                closeTab(t.id);
              }}
              className="rounded p-0.5 hover:bg-black/10 dark:hover:bg-white/15"
            >
              <X size={11} />
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={addTab}
          aria-label="New tab"
          className="mb-1 rounded-md p-1.5 text-slate-600 hover:bg-black/8 dark:text-slate-300 dark:hover:bg-white/10"
        >
          <Plus size={14} />
        </button>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 px-3 py-1.5 text-xs dark:border-white/10">
        <button
          type="button"
          onClick={saveTab}
          className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium hover:bg-slate-100 dark:hover:bg-white/10"
        >
          <Save size={13} /> Save
        </button>
        <button
          type="button"
          onClick={downloadTab}
          className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium hover:bg-slate-100 dark:hover:bg-white/10"
        >
          <Download size={13} /> Export
        </button>
        <button
          type="button"
          onClick={() => setShowFind((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium ${
            showFind ? 'nexus-accent-soft-bg nexus-accent-text' : 'hover:bg-slate-100 dark:hover:bg-white/10'
          }`}
        >
          <Search size={13} /> Find
        </button>
        <button
          type="button"
          onClick={() => setWordWrap((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium ${
            wordWrap ? 'nexus-accent-soft-bg nexus-accent-text' : 'hover:bg-slate-100 dark:hover:bg-white/10'
          }`}
        >
          <WrapText size={13} /> Wrap
        </button>
        <select
          value={fontSize}
          onChange={(e) => setFontSize(Number(e.target.value))}
          aria-label="Font size"
          className="ml-auto rounded border border-slate-300 bg-transparent px-2 py-0.5 text-xs dark:border-white/15"
        >
          {[12, 14, 16, 18, 22].map((sz) => (
            <option key={sz} value={sz}>
              {sz}px
            </option>
          ))}
        </select>
      </div>

      {showFind && (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-white/10 dark:bg-black/20">
          <input
            type="text"
            value={findText}
            onChange={(e) => setFindText(e.target.value)}
            placeholder="Find..."
            className="rounded border border-slate-300 bg-white px-2 py-1 dark:border-white/15 dark:bg-black/40"
          />
          <input
            type="text"
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            placeholder="Replace with..."
            className="rounded border border-slate-300 bg-white px-2 py-1 dark:border-white/15 dark:bg-black/40"
          />
          <button
            type="button"
            onClick={handleReplaceAll}
            className="nexus-accent-bg rounded px-3 py-1 font-medium text-white"
          >
            Replace all
          </button>
        </div>
      )}

      <textarea
        value={activeTab.content}
        onChange={(e) => updateActiveContent(e.target.value)}
        placeholder="Start typing..."
        style={{ fontSize: `${fontSize}px` }}
        className={`min-h-0 flex-1 resize-none bg-transparent p-4 font-mono leading-relaxed focus:outline-none ${
          wordWrap ? 'whitespace-pre-wrap' : 'whitespace-pre overflow-x-auto'
        }`}
      />

      <div className="flex h-7 shrink-0 items-center justify-between border-t border-slate-200 bg-slate-50 px-3 text-[11px] text-slate-500 tabular-nums dark:border-white/10 dark:bg-[#141820]">
        <span>
          {activeTab.content.length} characters · {words} words
        </span>
        <span>UTF-8 · Plain text</span>
      </div>
    </div>
  );
}
