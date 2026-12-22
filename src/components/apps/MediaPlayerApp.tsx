import React, { useEffect, useRef, useState } from 'react';
import {
  Music,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BUILTIN_AUDIO_TRACKS, playSynthNote } from '../../utils/audioSynth';

interface MediaItem {
  id: string;
  title: string;
  artist: string;
  durationSec: number;
  kind: 'synth' | 'audio' | 'video';
  src?: string;
  synthIndex?: number;
}

interface MediaPlayerAppProps {
  volume: number;
  muted: boolean;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
}

export function MediaPlayerApp({
  volume,
  muted,
  onVolumeChange,
  onToggleMute,
}: MediaPlayerAppProps) {
  const [playlist, setPlaylist] = useState<MediaItem[]>(
    BUILTIN_AUDIO_TRACKS.map((t, i) => ({
      id: t.id,
      title: t.title,
      artist: t.artist,
      durationSec: t.durationSec,
      kind: 'synth',
      synthIndex: i,
    }))
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const current = playlist[activeIndex];

  // Synth playback loop
  useEffect(() => {
    if (!playing || current.kind !== 'synth') return;
    const track = BUILTIN_AUDIO_TRACKS[current.synthIndex ?? 0];
    let step = 0;
    const vol = muted ? 0 : volume / 100;
    playSynthNote(track.notes[0], track.wave, vol);
    const timer = window.setInterval(() => {
      step = (step + 1) % track.notes.length;
      playSynthNote(track.notes[step], track.wave, muted ? 0 : volume / 100);
      setElapsed((prev) => {
        if (prev + 1.5 >= current.durationSec) {
          setActiveIndex((idx) => (idx + 1) % playlist.length);
          return 0;
        }
        return prev + 1.5;
      });
    }, 1500);
    return () => window.clearInterval(timer);
  }, [playing, current, volume, muted, playlist.length]);

  // Native audio/video volume sync
  useEffect(() => {
    const v = muted ? 0 : volume / 100;
    if (audioRef.current) audioRef.current.volume = v;
    if (videoRef.current) videoRef.current.volume = v;
  }, [volume, muted, activeIndex]);

  // Visualizer bar canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || current.kind === 'video') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const draw = (t: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      const bars = 32;
      const bw = w / bars - 4;
      for (let i = 0; i < bars; i++) {
        const amp = playing
          ? 0.25 + 0.65 * Math.abs(Math.sin(t / 320 + i * 0.45) * Math.cos(t / 580 + i * 0.2))
          : 0.08;
        const bh = Math.max(6, amp * (h - 24));
        ctx.fillStyle = playing ? '#38bdf8' : 'rgba(148,163,184,0.35)';
        ctx.fillRect(i * (bw + 4) + 2, h - bh, bw, bh);
      }
      if (playing) raf = requestAnimationFrame(draw);
    };
    draw(performance.now());
    return () => cancelAnimationFrame(raf);
  }, [playing, current.kind]);

  const handleImportMedia = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const kind = file.type.startsWith('video/') ? 'video' : 'audio';
    const item: MediaItem = {
      id: `media-${Date.now()}`,
      title: file.name.replace(/\.[^.]+$/, ''),
      artist: 'Local file',
      durationSec: 180,
      kind,
      src: url,
    };
    setPlaylist((prev) => [...prev, item]);
    setActiveIndex(playlist.length);
    setElapsed(0);
    setPlaying(true);
    e.target.value = '';
  };

  const togglePlay = () => {
    if (current.kind === 'audio' && audioRef.current) {
      if (playing) audioRef.current.pause();
      else audioRef.current.play().catch(() => {});
    } else if (current.kind === 'video' && videoRef.current) {
      if (playing) videoRef.current.pause();
      else videoRef.current.play().catch(() => {});
    }
    setPlaying((p) => !p);
  };

  const formatTime = (sec: number) => {
    const s = Math.max(0, Math.floor(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };

  return (
    <div className="flex h-full flex-col bg-[#11151d] text-slate-100 sm:flex-row">
      <div className="flex min-w-0 flex-1 flex-col p-5">
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden rounded-xl bg-gradient-to-b from-slate-800/70 to-slate-950 p-4">
          {current.kind === 'video' && current.src ? (
            <video
              ref={videoRef}
              src={current.src}
              controls
              className="max-h-full max-w-full rounded-lg"
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
            />
          ) : (
            <>
              <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl nexus-accent-bg shadow-lg">
                <Music size={28} />
              </div>
              <div className="text-lg font-semibold">{current.title}</div>
              <div className="mt-0.5 text-xs text-slate-400">{current.artist}</div>
              <canvas
                ref={canvasRef}
                width={420}
                height={96}
                data-testid="media-visualizer"
                className="mt-6 h-24 w-full max-w-md"
              />
              {current.kind === 'audio' && current.src && (
                <audio
                  ref={audioRef}
                  src={current.src}
                  onTimeUpdate={(e) => setElapsed(e.currentTarget.currentTime)}
                  onEnded={() => setActiveIndex((i) => (i + 1) % playlist.length)}
                />
              )}
            </>
          )}
        </div>

        {/* Transport */}
        <div className="mt-4 space-y-3">
          <div className="flex items-center gap-3 text-[11px] font-mono tabular-nums text-slate-400">
            <span>{formatTime(elapsed)}</span>
            <input
              type="range"
              min={0}
              max={current.durationSec}
              value={Math.min(elapsed, current.durationSec)}
              onChange={(e) => {
                const next = Number(e.target.value);
                setElapsed(next);
                if (audioRef.current) audioRef.current.currentTime = next;
              }}
              className="nexus-slider flex-1"
            />
            <span>{formatTime(current.durationSec)}</span>
          </div>

          <div className="flex items-center justify-between">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs hover:bg-white/10">
              <Upload size={13} /> Open file
              <input type="file" accept="audio/*,video/*" onChange={handleImportMedia} className="hidden" />
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous track"
                onClick={() => {
                  setActiveIndex((i) => (i - 1 + playlist.length) % playlist.length);
                  setElapsed(0);
                }}
                className="rounded-full p-2 hover:bg-white/10"
              >
                <SkipBack size={18} />
              </button>
              <button
                type="button"
                aria-label={playing ? 'Pause playback' : 'Start playback'}
                onClick={togglePlay}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full nexus-accent-bg text-white shadow-lg"
              >
                {playing ? <Pause size={20} /> : <Play size={20} fill="currentColor" />}
              </button>
              <button
                type="button"
                aria-label="Next track"
                onClick={() => {
                  setActiveIndex((i) => (i + 1) % playlist.length);
                  setElapsed(0);
                }}
                className="rounded-full p-2 hover:bg-white/10"
              >
                <SkipForward size={18} />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button type="button" onClick={onToggleMute} aria-label="Toggle mute">
                {muted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={muted ? 0 : volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                className="nexus-slider w-20"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Playlist */}
      <aside className="border-t border-white/10 bg-[#151a24] p-3 sm:w-56 sm:border-l sm:border-t-0 overflow-y-auto">
        <div className="mb-2 text-xs font-semibold text-slate-300">Playlist</div>
        <div className="space-y-1">
          {playlist.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveIndex(idx);
                setElapsed(0);
                setPlaying(true);
              }}
              className={`block w-full rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                idx === activeIndex
                  ? 'nexus-accent-soft-bg text-sky-300 font-medium'
                  : 'text-slate-300 hover:bg-white/8'
              }`}
            >
              <div className="truncate">{item.title}</div>
              <div className="text-[11px] text-slate-500">{item.artist}</div>
            </button>
          ))}
        </div>
      </aside>
    </div>
  );
}
