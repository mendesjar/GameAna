import { createBoard } from '../game/rules';
import type { AlbumKey, BoardState, DifficultyKey, PlayerIndex } from '../game/types';

/** Estado completo de uma sala online. Vai inteiro pela rede a cada jogada. */
export interface RoomState {
  board: BoardState;
  players: [string | null, string | null];
  album: AlbumKey;
  difficulty: DifficultyKey;
  round: number;
  startedAt: number | null;
  finishedAt: number | null;
}

export interface RoomConfig {
  nick: string;
  album: AlbumKey;
  difficulty: DifficultyKey;
}

export const createRoom = ({ nick, album, difficulty }: RoomConfig): RoomState => ({
  board: createBoard(album, difficulty, 0),
  players: [nick, null],
  album,
  difficulty,
  round: 0,
  startedAt: null,
  finishedAt: null,
});

/** Nova partida na mesma sala; quem começa alterna a cada rodada. */
export const rematch = (room: RoomState): RoomState => {
  const round = room.round + 1;
  return {
    ...room,
    board: createBoard(room.album, room.difficulty, (round % 2) as PlayerIndex),
    round,
    startedAt: null,
    finishedAt: null,
  };
};

export const withPlayerName = (room: RoomState, player: PlayerIndex, nick: string): RoomState => {
  if (room.players[player] === nick) return room;
  const players: RoomState['players'] = [...room.players];
  players[player] = nick;
  return { ...room, players };
};
