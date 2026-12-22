import { useState } from 'react';
import {
  Bold,
  Code,
  Download,
  Eye,
  Heading2,
  Italic,
  List,
  Save,
} from 'lucide-react';
import type { FileNode } from '../../types/os';
import { createNode } from '../../utils/filesystem';

interface TextEditorAppProps {
  files: FileNode[];
  initialFileId?: string;
  onChangeFiles: (next: FileNode[]) => void;
  onNotify: (title: string, body: string) => void;
}

export function TextEditorApp({ files, initialFileId, onChangeFiles, onNotify }: TextEditorAppProps) {
  const initialFile = initialFileId ? files.find((f) => f.id === initialFileId && !f.trashed) : undefined;

  const [fileId, setFileId] = useState<string | undefined>(initialFile?.id);
  const [title, setTitle] = useState(initialFile?.name ?? 'Document.md');
  const [content, setContent] = useState(
    initialFile?.content ??
      '# New Document\n\nWrite notes, specifications, or **Markdown** guides here.\n\n- Works offline\n- Saves directly to File Explorer\n- Exports as `.md`\n'
  );
  const [preview, setPreview] = useState(false);

  const insertToken = (before: string, after = '') => {
    setContent((prev) => `${prev}${prev.endsWith('\n') || !prev ? '' : ' '}${before}text${after}`);
  };

  const saveDocument = () => {
    const safeName = title.trim() || 'Document.md';
    if (fileId) {
      onChangeFiles(
        files.map((f) =>
          f.id === fileId
            ? { ...f, name: safeName, content, size: new TextEncoder().encode(content).length, updatedAt: Date.now() }
            : f
        )
      );
      onNotify('Saved', `Updated ${safeName}.`);
    } else {
      const res = createNode(files, {
        parentId: 'docs',
        name: safeName,
        type: 'file',
        mimeType: 'text/markdown',
        content,
      });
      onChangeFiles(res.files);
      setFileId(res.created.id);
      setTitle(res.created.name);
      onNotify('Saved to Documents', `Created ${res.created.name}.`);
    }
  };

  const exportMd = () => {
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = title.endsWith('.md') ? title : `${title}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const words = content.trim() ? content.trim().split(/\s+/).length : 0;

  return (
    <div className="flex h-full flex-col bg-white text-slate-900 dark:bg-[#191d24] dark:text-slate-100">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-white/10 dark:bg-[#141820]">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          aria-label="Document filename"
          className="w-44 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium dark:border-white/15 dark:bg-black/30"
        />
        <button
          type="button"
          onClick={() => insertToken('**', '**')}
          aria-label="Bold"
          className="rounded p-1.5 hover:bg-slate-200/70 dark:hover:bg-white/10"
        >
          <Bold size={14} />
        </button>
        <button
          type="button"
          onClick={() => insertToken('*', '*')}
          aria-label="Italic"
          className="rounded p-1.5 hover:bg-slate-200/70 dark:hover:bg-white/10"
        >
          <Italic size={14} />
        </button>
        <button
          type="button"
          onClick={() => insertToken('\n## ')}
          aria-label="Heading"
          className="rounded p-1.5 hover:bg-slate-200/70 dark:hover:bg-white/10"
        >
          <Heading2 size={14} />
        </button>
        <button
          type="button"
          onClick={() => insertToken('\n- ')}
          aria-label="Bullet list"
          className="rounded p-1.5 hover:bg-slate-200/70 dark:hover:bg-white/10"
        >
          <List size={14} />
        </button>
        <button
          type="button"
          onClick={() => insertToken('`', '`')}
          aria-label="Inline code"
          className="rounded p-1.5 hover:bg-slate-200/70 dark:hover:bg-white/10"
        >
          <Code size={14} />
        </button>

        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPreview((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium ${
              preview ? 'nexus-accent-soft-bg nexus-accent-text' : 'hover:bg-slate-200/70 dark:hover:bg-white/10'
            }`}
          >
            <Eye size={13} /> {preview ? 'Edit' : 'Preview'}
          </button>
          <button
            type="button"
            onClick={saveDocument}
            className="inline-flex items-center gap-1 nexus-accent-bg rounded-md px-3 py-1 font-medium text-white"
          >
            <Save size={13} /> Save
          </button>
          <button
            type="button"
            onClick={exportMd}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1 font-medium dark:border-white/15"
          >
            <Download size={13} /> .md
          </button>
        </div>
      </div>

      {preview ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-6">
          <div className="mx-auto max-w-2xl space-y-3 text-sm leading-relaxed">
            {content.split('\n').map((line, i) => {
              if (line.startsWith('# ')) {
                return (
                  <h1 key={i} className="text-2xl font-bold">
                    {line.slice(2)}
                  </h1>
                );
              }
              if (line.startsWith('## ')) {
                return (
                  <h2 key={i} className="mt-4 text-lg font-semibold">
                    {line.slice(3)}
                  </h2>
                );
              }
              if (line.startsWith('- ')) {
                return (
                  <div key={i} className="flex gap-2 pl-2">
                    <span>•</span>
                    <span>{renderInlineSimple(line.slice(2))}</span>
                  </div>
                );
              }
              if (!line.trim()) return <div key={i} className="h-2" />;
              return <p key={i}>{renderInlineSimple(line)}</p>;
            })}
          </div>
        </div>
      ) : (
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          aria-label="Document editor body"
          className="min-h-0 flex-1 resize-none bg-transparent p-6 font-mono text-sm leading-relaxed focus:outline-none"
        />
      )}

      <div className="flex h-7 shrink-0 items-center justify-between border-t border-slate-200 bg-slate-50 px-3 text-[11px] text-slate-500 tabular-nums dark:border-white/10 dark:bg-[#141820]">
        <span>{words} words · {content.length} chars</span>
        <span>Markdown Document</span>
      </div>
    </div>
  );
}

/** Safe React rendering of bold/italic/code tokens without raw HTML injection */
function renderInlineSimple(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return parts.map((p, idx) => {
    if (p.startsWith('**') && p.endsWith('**')) return <strong key={idx}>{p.slice(2, -2)}</strong>;
    if (p.startsWith('*') && p.endsWith('*')) return <em key={idx}>{p.slice(1, -1)}</em>;
    if (p.startsWith('`') && p.endsWith('`')) {
      return (
        <code key={idx} className="rounded bg-slate-200 px-1 py-0.5 font-mono text-xs dark:bg-white/10">
          {p.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{p}</span>;
  });
}
