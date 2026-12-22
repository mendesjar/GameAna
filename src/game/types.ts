export type AlbumKey = 'V1' | 'V2' | 'MIX';
export type DifficultyKey = 'facil' | 'medio' | 'dificil' | 'mestre';
export type ModeKey = 'classico' | 'relogio' | 'coracoes' | 'duelo';
export type PlayerIndex = 0 | 1;

export interface Settings {
  nick: string;
  nick2: string;
  mode: ModeKey;
  album: AlbumKey;
  difficulty: DifficultyKey;
}

export interface BoardEvent {
  id: number;
  kind: 'match' | 'miss';
  cards: [number, number];
  by: PlayerIndex;
}

/** Estado puro do tabuleiro: serializável para poder ir pela rede. */
export interface BoardState {
  deck: string[];
  /** Quem achou cada carta (null = ainda escondida). */
  foundBy: (PlayerIndex | null)[];
  /** Cartas viradas na jogada atual (0, 1 ou 2). */
  open: number[];
  turn: PlayerIndex;
  scores: [number, number];
  moves: number;
  combo: number;
  maxCombo: number;
  lastEvent: BoardEvent | null;
}

export interface GameRecord {
  nick: string;
  nick2?: string;
  mode: ModeKey;
  online?: boolean;
  album: AlbumKey;
  difficulty: DifficultyKey;
  pairs: number;
  time: number;
  moves: number;
  score?: number;
  stars?: number;
  won: boolean;
  scores?: [number, number];
  winner?: string | null;
  date: number;
}
