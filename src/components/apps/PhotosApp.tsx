import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Pause,
  Play,
  RotateCw,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { FileNode, OSSettings } from '../../types/os';
import { createNode } from '../../utils/filesystem';

interface PhotosAppProps {
  files: FileNode[];
  initialFileId?: string;
  onChangeFiles: (next: FileNode[]) => void;
  onUpdateSettings: (patch: Partial<OSSettings>) => void;
  onNotify: (title: string, body: string) => void;
}

export function PhotosApp({
  files,
  initialFileId,
  onChangeFiles,
  onUpdateSettings,
  onNotify,
}: PhotosAppProps) {
  const images = useMemo(
    () => files.filter((f) => !f.trashed && f.type === 'file' && f.mimeType.startsWith('image/') && f.content),
    [files]
  );

  const [selectedId, setSelectedId] = useState<string | null>(
    initialFileId && images.some((i) => i.id === initialFileId)
      ? initialFileId
      : images[0]?.id ?? null
  );
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [slideshow, setSlideshow] = useState(false);

  React.useEffect(() => {
    if (!slideshow || images.length < 2) return;
    const id = window.setInterval(() => {
      setSelectedId((cur) => {
        const idx = images.findIndex((i) => i.id === cur);
        return images[(idx + 1) % images.length].id;
      });
    }, 3000);
    return () => window.clearInterval(id);
  }, [slideshow, images]);

  const currentIdx = images.findIndex((i) => i.id === selectedId);
  const active = currentIdx >= 0 ? images[currentIdx] : images[0];

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const res = createNode(files, {
        parentId: 'pics',
        name: file.name,
        type: 'file',
        mimeType: file.type || 'image/png',
        size: file.size,
        content: reader.result,
      });
      onChangeFiles(res.files);
      setSelectedId(res.created.id);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="flex h-full flex-col bg-[#0f131a] text-slate-100">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-white/10 bg-[#141820] px-3 py-2 text-xs">
        <span className="mr-2 font-medium truncate max-w-[180px]">{active?.name ?? 'Photos'}</span>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
          aria-label="Zoom out"
          className="rounded p-1.5 hover:bg-white/10"
        >
          <ZoomOut size={14} />
        </button>
        <span className="w-11 text-center font-mono tabular-nums text-[11px]">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
          aria-label="Zoom in"
          className="rounded p-1.5 hover:bg-white/10"
        >
          <ZoomIn size={14} />
        </button>
        <button
          type="button"
          onClick={() => setRotation((r) => (r + 90) % 360)}
          aria-label="Rotate 90 degrees"
          className="rounded p-1.5 hover:bg-white/10"
        >
          <RotateCw size={14} />
        </button>
        <button
          type="button"
          onClick={() => setSlideshow((s) => !s)}
          className="inline-flex items-center gap-1 rounded px-2.5 py-1 hover:bg-white/10"
        >
          {slideshow ? <Pause size={13} /> : <Play size={13} />} Slideshow
        </button>
        {active?.content && (
          <button
            type="button"
            onClick={() => {
              onUpdateSettings({ customWallpaperUrl: active.content!, wallpaperId: 'custom' });
              onNotify('Wallpaper changed', `Set "${active.name}" as desktop wallpaper.`);
            }}
            className="nexus-accent-bg rounded px-2.5 py-1 font-medium text-white"
          >
            Set wallpaper
          </button>
        )}
        <label className="ml-auto inline-flex cursor-pointer items-center gap-1 rounded border border-white/15 px-2.5 py-1 hover:bg-white/10">
          <Upload size={13} /> Add photo
          <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
        </label>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4">
        {active?.content ? (
          <>
            <img
              src={active.content}
              alt={active.name}
              referrerPolicy="no-referrer"
              style={{ transform: `scale(${zoom}) rotate(${rotation}deg)` }}
              className="max-h-full max-w-full rounded-lg object-contain transition-transform duration-150"
            />
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Previous photo"
                  onClick={() =>
                    setSelectedId(images[(currentIdx - 1 + images.length) % images.length].id)
                  }
                  className="absolute left-3 rounded-full bg-black/50 p-2 text-white hover:bg-black/75"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  aria-label="Next photo"
                  onClick={() => setSelectedId(images[(currentIdx + 1) % images.length].id)}
                  className="absolute right-3 rounded-full bg-black/50 p-2 text-white hover:bg-black/75"
                >
                  <ChevronRight size={18} />
                </button>
              </>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center text-slate-400">
            <ImageIcon size={36} className="mb-2 opacity-40" />
            <p className="text-sm">No images found. Add a photo to begin.</p>
          </div>
        )}
      </div>

      {/* Filmstrip */}
      {images.length > 0 && (
        <div className="flex shrink-0 gap-2 overflow-x-auto border-t border-white/10 bg-[#141820] p-2">
          {images.map((img) => (
            <button
              key={img.id}
              type="button"
              onClick={() => {
                setSelectedId(img.id);
                setZoom(1);
                setRotation(0);
              }}
              className={`h-12 w-20 shrink-0 overflow-hidden rounded-md border-2 ${
                img.id === active?.id ? 'border-[var(--nexus-accent)]' : 'border-transparent opacity-65 hover:opacity-100'
              }`}
            >
              <img
                src={img.content}
                alt={img.name}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
