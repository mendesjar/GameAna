import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';

import { CARD_BACK, DEAL_STEP, MISS_DELAY, MISS_SHAKE, photoUrl } from '../game/config';
import { isPairMatch, isPairPending } from '../game/rules';
import type { BoardState } from '../game/types';
import { useFitBoard } from '../hooks/use-fit-board';

interface BoardProps {
  board: BoardState;
  onCardClick: (index: number) => void;
  /** Muda a cada nova partida, para refazer a animação de distribuir. */
  dealKey: string | number;
  revealAll?: boolean;
  hinted?: number[];
  paused?: boolean;
  /** Não é a vez deste jogador (online). */
  waiting?: boolean;
  won?: boolean;
  /** Pinta os pares do jogador 2 com outra cor. */
  twoPlayers?: boolean;
  tip?: ReactNode;
}

export const Board = ({
  board,
  onCardClick,
  dealKey,
  revealAll = false,
  hinted = [],
  paused = false,
  waiting = false,
  won = false,
  twoPlayers = false,
  tip,
}: BoardProps) => {
  const wrapperRef = useRef<HTMLElement>(null);
  const { cols, cardW, gap } = useFitBoard(wrapperRef, board.deck.length);

  const [dealing, setDealing] = useState(true);
  const [missing, setMissing] = useState<number[]>([]);
  const [popping, setPopping] = useState<number[]>([]);

  // Cada carta voa de um ponto diferente ao distribuir.
  const origins = useMemo(
    () =>
      board.deck.map(() => ({
        x: `${(Math.random() - 0.5) * 60}vw`,
        r: `${(Math.random() - 0.5) * 60}deg`,
      })),
    [dealKey],
  );

  useEffect(() => {
    setDealing(true);
    const t = setTimeout(() => setDealing(false), board.deck.length * DEAL_STEP + 650);
    return () => clearTimeout(t);
  }, [dealKey, board.deck.length]);

  // Par errado: as cartas tremem antes de voltar.
  const missKey = isPairPending(board) && !isPairMatch(board) ? board.open.join('-') : '';
  useEffect(() => {
    if (!missKey) return setMissing([]);
    const cards = missKey.split('-').map(Number);
    const t = setTimeout(() => setMissing(cards), MISS_DELAY - MISS_SHAKE);
    return () => clearTimeout(t);
  }, [missKey]);

  // Par certo: as cartas dão um pulinho.
  const event = board.lastEvent;
  useEffect(() => {
    if (!event || event.kind !== 'match') return;
    setPopping(event.cards);
    const t = setTimeout(() => setPopping([]), 650);
    return () => clearTimeout(t);
  }, [event?.id, event?.kind]);

  const style = {
    '--gap': `${gap}px`,
    '--card-w': `${cardW}px`,
    '--radius': `${Math.max(8, Math.round(cardW * 0.1))}px`,
    gridTemplateColumns: `repeat(${cols}, ${cardW}px)`,
  } as CSSProperties;

  return (
    <section className="board-wrap" ref={wrapperRef}>
      <div
        key={dealKey}
        className={`board ${paused ? 'paused' : ''} ${waiting ? 'waiting' : ''} ${won ? 'won' : ''}`}
        style={style}
        aria-label="Cartas"
      >
        {board.deck.map((photo, i) => {
          const found = board.foundBy[i];
          const up = revealAll || board.open.includes(i);
          const classes = [
            'card',
            dealing && 'deal',
            found !== null && 'found',
            found === 1 && twoPlayers && 'p2',
            up && found === null && 'up',
            hinted.includes(i) && 'hinted',
            missing.includes(i) && 'miss',
            popping.includes(i) && 'pop',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <button
              key={i}
              type="button"
              data-card={i}
              className={classes}
              onClick={() => onCardClick(i)}
              aria-label={found !== null ? 'Par encontrado - ver foto' : `Carta ${i + 1}`}
              style={
                {
                  '--i': i,
                  '--from-x': origins[i]?.x,
                  '--from-r': origins[i]?.r,
                } as CSSProperties
              }
            >
              <div className="card-inner">
                <div className="face back" style={{ backgroundImage: `url(${CARD_BACK})` }} />
                <div className="face front" style={{ backgroundImage: `url(${photoUrl(photo)})` }} />
              </div>
            </button>
          );
        })}
      </div>
      {tip && <p className="board-tip">{tip}</p>}
    </section>
  );
};
