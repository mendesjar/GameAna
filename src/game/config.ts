import type { AlbumKey, DifficultyKey, ModeKey } from './types';

const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const photosOf = (version: 'V1' | 'V2') => range(10).map((i) => `foto_${version}_${i}.jpeg`);

export const IMAGES = '/images';
export const CARD_BACK = `${IMAGES}/foto_base.jpeg`;
export const photoUrl = (photo: string) => `${IMAGES}/${photo}`;

export const ALBUMS: Record<AlbumKey, { label: string; photos: string[]; backgrounds: string[] }> = {
  V1: { label: 'Álbum 1', photos: photosOf('V1'), backgrounds: ['foto_V1_background.png'] },
  V2: { label: 'Álbum 2', photos: photosOf('V2'), backgrounds: ['foto_V2_background.png'] },
  MIX: {
    label: 'Os dois',
    photos: [...photosOf('V1'), ...photosOf('V2')],
    backgrounds: ['foto_V1_background.png', 'foto_V2_background.png'],
  },
};

export const DIFFICULTIES: Record<DifficultyKey, { label: string; pairs: number; requires?: AlbumKey }> = {
  facil: { label: 'Fácil', pairs: 6 },
  medio: { label: 'Médio', pairs: 8 },
  dificil: { label: 'Difícil', pairs: 10 },
  mestre: { label: 'Mestre', pairs: 15, requires: 'MIX' },
};

export const MODES: Record<ModeKey, { label: string; desc: string }> = {
  classico: { label: 'Clássico', desc: 'Ache todos os pares no seu ritmo.' },
  relogio: { label: 'Contra o relógio', desc: 'Tempo limitado. Cada par dá +3s.' },
  coracoes: { label: 'Corações', desc: 'Memorize as cartas e não erre demais.' },
  duelo: { label: 'Duelo', desc: 'Dois jogadores: no mesmo aparelho ou online.' },
};

export const pairCountFor = (album: AlbumKey, difficulty: DifficultyKey) =>
  Math.min(DIFFICULTIES[difficulty].pairs, ALBUMS[album].photos.length);

export const isDifficultyAllowed = (album: AlbumKey, difficulty: DifficultyKey) => {
  const { requires } = DIFFICULTIES[difficulty];
  return !requires || requires === album;
};

export const randomBackground = (album: AlbumKey) => {
  const list = ALBUMS[album].backgrounds;
  return `${IMAGES}/${list[Math.floor(Math.random() * list.length)]}`;
};

/* Regras dos modos solo */
export const MATCH_POINTS = 100;
export const COMBO_POINTS = 50;
export const HINT_COST = 50;
export const TIME_ATTACK_BONUS = 3;
export const timeLimitFor = (pairs: number) => pairs * 5 + 10;
export const livesFor = (pairs: number) => Math.ceil(pairs / 2) + 1;
export const previewSecondsFor = (pairs: number) => Math.min(6, 2 + Math.round(pairs / 4));

/* Ritmo das animações (ms) */
export const MATCH_DELAY = 420;
export const MISS_DELAY = 750;
export const MISS_SHAKE = 450;
export const DEAL_STEP = 35;

export const formatTime = (totalSeconds: number) => {
  const s = Math.max(0, Math.round(totalSeconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};
