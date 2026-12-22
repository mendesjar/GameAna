import { ALBUMS, pairCountFor } from './config';
import type { AlbumKey, BoardState, DifficultyKey, PlayerIndex } from './types';

export const shuffle = <T>(list: readonly T[]): T[] => {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

export const createBoard = (
  album: AlbumKey,
  difficulty: DifficultyKey,
  startTurn: PlayerIndex = 0,
): BoardState => {
  const photos = shuffle(ALBUMS[album].photos).slice(0, pairCountFor(album, difficulty));
  const deck = shuffle([...photos, ...photos]);
  return {
    deck,
    foundBy: deck.map(() => null),
    open: [],
    turn: startTurn,
    scores: [0, 0],
    moves: 0,
    combo: 0,
    maxCombo: 0,
    lastEvent: null,
  };
};

export const pairCount = (state: BoardState) => state.deck.length / 2;
export const matchedPairs = (state: BoardState) => state.foundBy.filter((f) => f !== null).length / 2;
export const isFinished = (state: BoardState) => state.foundBy.every((f) => f !== null);
export const isPairPending = (state: BoardState) => state.open.length === 2;
export const isPairMatch = (state: BoardState) =>
  isPairPending(state) && state.deck[state.open[0]] === state.deck[state.open[1]];

export const canFlip = (state: BoardState, index: number, who: PlayerIndex) =>
  who === state.turn &&
  state.open.length < 2 &&
  state.foundBy[index] === null &&
  !state.open.includes(index);

/** Vira uma carta. Retorna null se a jogada não for válida. */
export const flip = (state: BoardState, index: number, who: PlayerIndex): BoardState | null => {
  if (!canFlip(state, index, who)) return null;
  const open = [...state.open, index];
  return { ...state, open, moves: open.length === 2 ? state.moves + 1 : state.moves };
};

/**
 * Resolve o par virado. É determinística: os dois jogadores online chegam
 * ao mesmo estado mesmo que ambos a executem.
 */
export const resolve = (state: BoardState, switchTurnOnMiss: boolean): BoardState => {
  if (!isPairPending(state)) return state;
  const [a, b] = state.open as [number, number];
  const id = (state.lastEvent?.id ?? 0) + 1;
  const by = state.turn;

  if (state.deck[a] === state.deck[b]) {
    const foundBy = [...state.foundBy];
    foundBy[a] = by;
    foundBy[b] = by;
    const scores: [number, number] = [...state.scores];
    scores[by] += 1;
    const combo = state.combo + 1;
    return {
      ...state,
      foundBy,
      scores,
      open: [],
      combo,
      maxCombo: Math.max(state.maxCombo, combo),
      lastEvent: { id, kind: 'match', cards: [a, b], by },
    };
  }

  return {
    ...state,
    open: [],
    combo: 0,
    turn: switchTurnOnMiss ? ((1 - by) as PlayerIndex) : by,
    lastEvent: { id, kind: 'miss', cards: [a, b], by },
  };
};

export const winnerOf = (state: BoardState): PlayerIndex | null => {
  const [s1, s2] = state.scores;
  return s1 === s2 ? null : s1 > s2 ? 0 : 1;
};

export const starsFor = (moves: number, pairs: number) => {
  const ratio = moves / pairs;
  if (ratio <= 1.6) return 3;
  if (ratio <= 2.4) return 2;
  return 1;
};
