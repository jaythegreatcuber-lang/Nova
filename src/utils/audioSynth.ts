let sharedCtx: AudioContext | null = null;

function getAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    sharedCtx = new Ctx();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function playChime(type: 'notify' | 'alarm' | 'click' = 'notify', volume: number = 0.5): void {
  const ctx = getAudioCtx();
  if (!ctx || volume <= 0) return;
  const now = ctx.currentTime;
  const gain = ctx.createGain();
  gain.connect(ctx.destination);

  const v = Math.min(1, Math.max(0.01, volume)) * 0.16;
  const osc = ctx.createOscillator();
  osc.connect(gain);

  if (type === 'notify') {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.12);
    gain.gain.setValueAtTime(v, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.start(now);
    osc.stop(now + 0.33);
  } else if (type === 'alarm') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(784, now);
    osc.frequency.setValueAtTime(987.77, now + 0.18);
    osc.frequency.setValueAtTime(784, now + 0.36);
    gain.gain.setValueAtTime(v * 1.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc.start(now);
    osc.stop(now + 0.66);
  } else {
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    gain.gain.setValueAtTime(v * 0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.start(now);
    osc.stop(now + 0.06);
  }
}

export interface SynthTrack {
  id: string;
  title: string;
  artist: string;
  durationSec: number;
  notes: number[];
  wave: OscillatorType;
}

export const BUILTIN_AUDIO_TRACKS: SynthTrack[] = [
  {
    id: 'track-cobalt',
    title: 'Cobalt Horizon',
    artist: 'NEXUS Ambient',
    durationSec: 48,
    notes: [261.63, 329.63, 392.0, 493.88, 392.0, 329.63],
    wave: 'sine',
  },
  {
    id: 'track-alpine',
    title: 'Alpine Focus',
    artist: 'NEXUS Ambient',
    durationSec: 54,
    notes: [220.0, 261.63, 329.63, 392.0, 329.63, 293.66],
    wave: 'triangle',
  },
  {
    id: 'track-coastal',
    title: 'Coastal Morning',
    artist: 'NEXUS Ambient',
    durationSec: 42,
    notes: [293.66, 369.99, 440.0, 587.33, 440.0, 369.99],
    wave: 'sine',
  },
];

export function playSynthNote(freq: number, wave: OscillatorType, volume: number, duration = 1.6): void {
  const ctx = getAudioCtx();
  if (!ctx || volume <= 0) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(Math.min(0.14, volume * 0.14), now + 0.18);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.05);
}
