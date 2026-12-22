import React, { useEffect, useRef, useState } from 'react';
import { Camera, Download, Eraser, Highlighter, Pen, Save, Square, Trash2 } from 'lucide-react';
import type { FileNode } from '../../types/os';
import { createNode } from '../../utils/filesystem';

interface SnippingToolAppProps {
  wallpaperUrl: string;
  files: FileNode[];
  onChangeFiles: (next: FileNode[]) => void;
  onNotify: (title: string, body: string) => void;
}

export function SnippingToolApp({
  wallpaperUrl,
  files,
  onChangeFiles,
  onNotify,
}: SnippingToolAppProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState<'pen' | 'highlighter' | 'rect' | 'eraser'>('pen');
  const [color, setColor] = useState('#ef4444');
  const [capturing, setCapturing] = useState(false);
  const drawingRef = useRef<{ active: boolean; startX: number; startY: number; snap?: ImageData }>({
    active: false,
    startX: 0,
    startY: 0,
  });

  const paintWallpaperBackdrop = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    };
    img.onerror = () => {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    };
    img.src = wallpaperUrl;
  };

  useEffect(() => {
    paintWallpaperBackdrop();
  }, []);

  const captureScreen = async () => {
    setCapturing(true);
    try {
      if (navigator.mediaDevices?.getDisplayMedia) {
        const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        const video = document.createElement('video');
        video.srcObject = stream;
        await video.play();
        const canvas = canvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
        }
        stream.getTracks().forEach((t) => t.stop());
        onNotify('Screenshot captured', 'Annotate or save your snip.');
      } else {
        paintWallpaperBackdrop();
        onNotify('Desktop canvas loaded', 'Screen capture API unavailable here; loaded current wallpaper for annotation.');
      }
    } catch {
      paintWallpaperBackdrop();
      onNotify('Capture cancelled', 'Loaded current desktop backdrop onto the canvas.');
    } finally {
      setCapturing(false);
    }
  };

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const { x, y } = getCoords(e);
    drawingRef.current = {
      active: true,
      startX: x,
      startY: y,
      snap: tool === 'rect' ? ctx.getImageData(0, 0, canvas.width, canvas.height) : undefined,
    };
    if (tool !== 'rect') {
      ctx.beginPath();
      ctx.moveTo(x, y);
    }
  };

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current.active) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const { x, y } = getCoords(e);

    if (tool === 'rect' && drawingRef.current.snap) {
      ctx.putImageData(drawingRef.current.snap, 0, 0);
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.strokeRect(
        drawingRef.current.startX,
        drawingRef.current.startY,
        x - drawingRef.current.startX,
        y - drawingRef.current.startY
      );
      return;
    }

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (tool === 'eraser') {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 18;
      ctx.globalAlpha = 1;
    } else if (tool === 'highlighter') {
      ctx.strokeStyle = color;
      ctx.lineWidth = 18;
      ctx.globalAlpha = 0.25;
    } else {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 1;
    }
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.globalAlpha = 1;
  };

  const onUp = () => {
    drawingRef.current.active = false;
  };

  const saveToFiles = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const name = `Snip-${new Date().toISOString().slice(11, 19).replace(/:/g, '-')}.png`;
    const res = createNode(files, {
      parentId: 'pics',
      name,
      type: 'file',
      mimeType: 'image/png',
      size: Math.round(dataUrl.length * 0.75),
      content: dataUrl,
    });
    onChangeFiles(res.files);
    onNotify('Snip saved', `Saved "${name}" to Pictures.`);
  };

  const downloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `NEXUS-Snip-${Date.now()}.png`;
    a.click();
  };

  return (
    <div className="flex h-full flex-col bg-[#141820] text-slate-100">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-white/10 px-3 py-2 text-xs">
        <button
          type="button"
          onClick={captureScreen}
          disabled={capturing}
          className="inline-flex items-center gap-1.5 nexus-accent-bg rounded-md px-3 py-1.5 font-medium text-white"
        >
          <Camera size={14} /> {capturing ? 'Capturing...' : 'New snip'}
        </button>

        <div className="mx-1 h-4 w-px bg-white/15" />

        {[
          { id: 'pen', icon: Pen, label: 'Pen' },
          { id: 'highlighter', icon: Highlighter, label: 'Highlighter' },
          { id: 'rect', icon: Square, label: 'Rectangle' },
          { id: 'eraser', icon: Eraser, label: 'Eraser' },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              aria-label={t.label}
              onClick={() => setTool(t.id as 'pen' | 'highlighter' | 'rect' | 'eraser')}
              className={`rounded-md p-1.5 ${tool === t.id ? 'bg-white/20 text-white' : 'text-slate-300 hover:bg-white/10'}`}
            >
              <Icon size={14} />
            </button>
          );
        })}

        <div className="flex items-center gap-1 pl-1">
          {['#ef4444', '#38bdf8', '#22c55e', '#facc15', '#ffffff'].map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Color ${c}`}
              onClick={() => setColor(c)}
              className={`h-4 w-4 rounded-full border ${color === c ? 'border-white scale-110' : 'border-transparent'}`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={paintWallpaperBackdrop}
          aria-label="Clear annotations"
          className="rounded-md p-1.5 text-slate-300 hover:bg-white/10"
        >
          <Trash2 size={14} />
        </button>

        <div className="ml-auto flex gap-1.5">
          <button
            type="button"
            onClick={saveToFiles}
            className="inline-flex items-center gap-1 rounded-md border border-white/20 px-2.5 py-1.5 hover:bg-white/10"
          >
            <Save size={13} /> Save
          </button>
          <button
            type="button"
            onClick={downloadPng}
            className="inline-flex items-center gap-1 rounded-md border border-white/20 px-2.5 py-1.5 hover:bg-white/10"
          >
            <Download size={13} /> PNG
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4">
        <canvas
          ref={canvasRef}
          width={960}
          height={540}
          data-testid="snipping-canvas"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerLeave={onUp}
          className="max-h-full max-w-full cursor-crosshair touch-none rounded-lg border border-white/15 shadow-2xl"
        />
      </div>
    </div>
  );
}
