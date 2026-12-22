// Efeitos sonoros sintetizados com Web Audio (sem arquivos de áudio).
import { loadSoundEnabled, saveSoundEnabled } from '../game/storage';

type Effect = 'flip' | 'match' | 'miss' | 'combo' | 'hint' | 'tick' | 'win' | 'lose' | 'join';

let ctx: AudioContext | null = null;
let enabled = loadSoundEnabled();
const listeners = new Set<(enabled: boolean) => void>();

const getCtx = () => {
  if (!ctx) {
    const AudioCtx =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
};

const tone = (freq: number, start: number, duration: number, type: OscillatorType, volume: number) => {
  const audio = getCtx();
  if (!audio) return;
  const t = audio.currentTime + start;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(audio.destination);
  osc.start(t);
  osc.stop(t + duration + 0.02);
};

const sequence = (notes: number[], step: number, type: OscillatorType, volume: number) =>
  notes.forEach((f, i) => tone(f, i * step, step * 1.6, type, volume));

const effects: Record<Effect, () => void> = {
  flip: () => tone(660, 0, 0.07, 'triangle', 0.08),
  match: () => sequence([660, 880, 1175], 0.08, 'sine', 0.14),
  miss: () => sequence([300, 220], 0.1, 'triangle', 0.1),
  combo: () => sequence([880, 1175, 1568], 0.06, 'square', 0.05),
  hint: () => sequence([1047, 1319, 1047], 0.07, 'sine', 0.08),
  tick: () => tone(1200, 0, 0.05, 'square', 0.04),
  join: () => sequence([523, 784], 0.1, 'sine', 0.12),
  win: () => sequence([523, 659, 784, 1047, 784, 1047, 1319], 0.11, 'triangle', 0.14),
  lose: () => sequence([440, 392, 349, 262], 0.16, 'sawtooth', 0.06),
};

export const Sound = {
  play(name: Effect) {
    if (enabled) effects[name]();
  },
  isEnabled: () => enabled,
  toggle() {
    enabled = !enabled;
    saveSoundEnabled(enabled);
    listeners.forEach((fn) => fn(enabled));
    return enabled;
  },
  subscribe(fn: (enabled: boolean) => void) {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  },
};
