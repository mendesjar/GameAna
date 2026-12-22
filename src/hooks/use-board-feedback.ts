import { useEffect, useRef } from 'react';

import { isFinished } from '../game/rules';
import type { BoardState, PlayerIndex } from '../game/types';
import { cardElement, Effects } from '../lib/effects';
import { Sound } from '../lib/sound';

interface Options {
  names?: [string, string] | null;
  me?: PlayerIndex | null;
}

export const useBoardFeedback = (board: BoardState, { names = null, me = null }: Options = {}) => {
  const openCount = useRef(board.open.length);
  const lastEventId = useRef(board.lastEvent?.id ?? 0);
  const deckKey = board.deck.join('|');
  const deck = useRef(deckKey);

  useEffect(() => {
    if (deck.current !== deckKey) {
      deck.current = deckKey;
      openCount.current = board.open.length;
      lastEventId.current = board.lastEvent?.id ?? 0;
      return;
    }

    if (board.open.length > openCount.current) Sound.play('flip');
    openCount.current = board.open.length;

    const event = board.lastEvent;
    if (!event || event.id === lastEventId.current) return;
    lastEventId.current = event.id;

    const [a, b] = event.cards;
    if (event.kind === 'match') {
      Sound.play('match');
      Effects.heartBurst(cardElement(a));
      Effects.heartBurst(cardElement(b));
      if (names) Effects.floatText(cardElement(b), `+1 ${names[event.by]}`);
      if (board.combo >= 2 && !isFinished(board)) {
        setTimeout(() => {
          Effects.banner(board.combo >= 4 ? `Incrível! x${board.combo}` : `Combo x${board.combo}!`);
          Sound.play('combo');
        }, 150);
      }
      return;
    }

    Sound.play('miss');
    if (names && board.turn !== event.by) {
      const label = me === null ? `Vez de ${names[board.turn]}` : board.turn === me ? 'Sua vez!' : `Vez de ${names[board.turn]}`;
      setTimeout(() => Effects.banner(label, board.turn === 1 ? 'plum' : ''), 120);
    }
  }, [board, deckKey, names, me]);
};
