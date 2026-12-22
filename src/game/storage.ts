import { ALBUMS, DIFFICULTIES, MODES, isDifficultyAllowed } from './config';
import type { GameRecord, Settings } from './types';

const KEYS = {
  settings: 'memoria_settings',
  records: 'memoria_records',
  sound: 'memoria_sound',
};

const read = <T>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
};

const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Armazenamento indisponível: o jogo segue sem salvar.
  }
};

export const DEFAULT_SETTINGS: Settings = {
  nick: '',
  nick2: '',
  mode: 'classico',
  album: 'V1',
  difficulty: 'dificil',
};

export const loadSettings = (): Settings => {
  const saved = { ...DEFAULT_SETTINGS, ...read<Partial<Settings>>(KEYS.settings, {}) };
  if (!MODES[saved.mode]) saved.mode = DEFAULT_SETTINGS.mode;
  if (!ALBUMS[saved.album]) saved.album = DEFAULT_SETTINGS.album;
  if (!DIFFICULTIES[saved.difficulty] || !isDifficultyAllowed(saved.album, saved.difficulty))
    saved.difficulty = DEFAULT_SETTINGS.difficulty;
  return saved;
};

export const saveSettings = (settings: Settings) => write(KEYS.settings, settings);

export const loadRecords = () => read<GameRecord[]>(KEYS.records, []);

export const addRecord = (record: GameRecord) =>
  write(KEYS.records, [...loadRecords(), record].slice(-200));

export const clearRecords = () => write(KEYS.records, []);

export const loadSoundEnabled = () => read(KEYS.sound, true);
export const saveSoundEnabled = (enabled: boolean) => write(KEYS.sound, enabled);
