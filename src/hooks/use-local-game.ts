import { useCallback, useEffect, useRef, useState } from 'react';

import {
  COMBO_POINTS,
  DEAL_STEP,
  HINT_COST,
  MATCH_DELAY,
  MATCH_POINTS,
  MISS_DELAY,
  TIME_ATTACK_BONUS,
  livesFor,
  pairCountFor,
  previewSecondsFor,
  randomBackground,
  timeLimitFor,
} from '../game/config';
import { createBoard, flip, isFinished, isPairMatch, isPairPending, resolve, starsFor, winnerOf } from '../game/rules';
import { addRecord, loadRecords } from '../game/storage';
import type { BoardState, PlayerIndex, Settings } from '../game/types';
import { cardElement, Effects } from '../lib/effects';
import { Sound } from '../lib/sound';
import { useLater } from './use-later';

export type LocalResult =
  | { kind: 'win'; bonus: number; finalScore: number; stars: number; newRecord: boolean }
  | { kind: 'lose'; reason: string }
  | { kind: 'duel'; winner: PlayerIndex | null };

const hintsFor = (settings: Settings) =>
  settings.mode === 'duelo' ? 0 : settings.difficulty === 'mestre' ? 2 : 1;

/** Toda a lógica das partidas no próprio aparelho (solo e duelo local). */
export const useLocalGame = (settings: Settings) => {
  const { mode, album, difficulty } = settings;
  const isDuel = mode === 'duelo';
  const pairs = pairCountFor(album, difficulty);
  const { later, clearAll } = useLater();

  const [round, setRound] = useState(0);
  const [board, setBoard] = useState<BoardState>(() => createBoard(album, difficulty));
  const [background, setBackground] = useState(() => randomBackground(album));
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [previewing, setPreviewing] = useState(mode === 'coracoes');
  const [previewReveal, setPreviewReveal] = useState(false);
  const [previewLeft, setPreviewLeft] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [timeLeft, setTimeLeft] = useState(timeLimitFor(pairs));
  const [lives, setLives] = useState(livesFor(pairs));
  const [score, setScore] = useState(0);
  const [hints, setHints] = useState(hintsFor(settings));
  const [hinted, setHinted] = useState<number[]>([]);
  const [result, setResult] = useState<LocalResult | null>(null);
  const [showEnd, setShowEnd] = useState(false);

  // Valores atuais para callbacks agendados.
  const live = useRef({ board, score, elapsed, timeLeft, lives, result });
  live.current = { board, score, elapsed, timeLeft, lives, result };

  /* ---------- Fim de jogo ---------- */

  const finish = useCallback(
    (won: boolean, reason = '') => {
      const s = live.current;
      if (s.result) return;
      const base = {
        nick: settings.nick,
        mode,
        album,
        difficulty,
        pairs,
        time: s.elapsed,
        moves: s.board.moves,
        date: Date.now(),
      };

      let next: LocalResult;
      if (isDuel) {
        const winner = winnerOf(s.board);
        addRecord({
          ...base,
          nick2: settings.nick2,
          scores: s.board.scores,
          winner: winner === null ? null : [settings.nick, settings.nick2][winner],
          won: true,
        });
        next = { kind: 'duel', winner };
      } else if (won) {
        const bonus =
          mode === 'relogio'
            ? s.timeLeft * 15
            : mode === 'coracoes'
              ? s.lives * 150
              : Math.max(0, pairs * 6 - s.elapsed) * 10;
        const finalScore = s.score + bonus;
        const stars = starsFor(s.board.moves, pairs);
        const previousBest = loadRecords()
          .filter((r) => r.won && r.mode === mode && r.difficulty === difficulty)
          .reduce((max, r) => Math.max(max, r.score ?? 0), 0);
        addRecord({ ...base, score: finalScore, stars, won: true });
        setScore(finalScore);
        next = { kind: 'win', bonus, finalScore, stars, newRecord: finalScore > previousBest };
      } else {
        addRecord({ ...base, score: s.score, stars: 0, won: false });
        next = { kind: 'lose', reason };
      }

      live.current.result = next;
      setResult(next);
      if (next.kind === 'lose') Sound.play('lose');
      else {
        Sound.play('win');
        Effects.confetti();
        later(() => Effects.confetti(100), 700);
      }
      later(() => setShowEnd(true), next.kind === 'lose' ? 1400 : 1100);
    },
    [settings, mode, album, difficulty, pairs, isDuel, later],
  );

  /* ---------- Relógio ---------- */

  const running = started && !paused && !result && !previewing;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setElapsed((e) => e + 1);
      if (mode === 'relogio') setTimeLeft((t) => t - 1);
    }, 1000);
    return () => clearInterval(id);
  }, [running, mode]);

  useEffect(() => {
    if (mode !== 'relogio' || !running) return;
    if (timeLeft <= 0) finish(false, 'O tempo acabou!');
    else if (timeLeft <= 10) Sound.play('tick');
  }, [timeLeft, mode, running, finish]);

  /* ---------- Jogadas ---------- */

  const flipCard = (index: number) => {
    if (paused || result || previewing || hinted.length) return;
    const next = flip(board, index, board.turn);
    if (!next) return;
    setStarted(true);
    setBoard(next);
  };

  // Resolve o par depois de um instante para dar tempo de ver as fotos.
  const pending = isPairPending(board);
  useEffect(() => {
    if (!pending) return;
    const delay = isPairMatch(board) ? MATCH_DELAY : MISS_DELAY;
    const id = setTimeout(() => setBoard((b) => resolve(b, isDuel)), delay);
    return () => clearTimeout(id);
  }, [pending, board.moves, isDuel]);

  // Consequências de cada acerto/erro.
  const eventId = board.lastEvent?.id;
  useEffect(() => {
    const event = board.lastEvent;
    if (!event || result) return;
    const [a, b] = event.cards;

    if (event.kind === 'match') {
      if (!isDuel) {
        const points = MATCH_POINTS + (board.combo - 1) * COMBO_POINTS;
        setScore((s) => s + points);
        Effects.floatText(cardElement(b), `+${points}`);
      }
      if (mode === 'relogio') {
        setTimeLeft((t) => t + TIME_ATTACK_BONUS);
        Effects.floatText(cardElement(a), `+${TIME_ATTACK_BONUS}s`, 'bonus');
      }
      if (isFinished(board)) later(() => finish(true), 600);
      return;
    }

    if (mode === 'coracoes') {
      const remaining = lives - 1;
      setLives(remaining);
      if (remaining <= 0) later(() => finish(false, 'Seus corações acabaram!'), 450);
    }
  }, [eventId]);

  /* ---------- Dica ---------- */

  const takeHint = () => {
    if (hints <= 0 || pending || paused || result || previewing || hinted.length) return;
    const hidden = board.deck.map((_, i) => i).filter((i) => board.foundBy[i] === null && !board.open.includes(i));
    const photo = board.open.length === 1 ? board.deck[board.open[0]] : board.deck[hidden[Math.floor(Math.random() * hidden.length)]];
    const targets = hidden.filter((i) => board.deck[i] === photo);
    if (!targets.length) return;

    setStarted(true);
    setHints((h) => h - 1);
    setScore((s) => Math.max(0, s - HINT_COST));
    setHinted(targets);
    Sound.play('hint');
    later(() => setHinted([]), 1100);
  };

  /* ---------- Memorização (modo Corações) ---------- */

  useEffect(() => {
    if (mode !== 'coracoes') return;
    const dealTime = pairs * 2 * DEAL_STEP + 650;
    const seconds = previewSecondsFor(pairs);
    later(() => {
      setPreviewReveal(true);
      setPreviewLeft(seconds);
      for (let s = 1; s <= seconds; s++) {
        later(() => {
          const left = seconds - s;
          setPreviewLeft(left);
          if (left > 0) Sound.play('tick');
        }, s * 1000);
      }
      later(() => setPreviewReveal(false), seconds * 1000);
      later(() => {
        setPreviewing(false);
        setStarted(true);
        Effects.banner('Valendo!');
      }, seconds * 1000 + 600);
    }, dealTime);
  }, [round, mode]);

  /* ---------- Pausa ---------- */

  const togglePause = useCallback(
    (force?: boolean) => {
      if (live.current.result || previewing) return;
      setPaused((p) => force ?? !p);
    },
    [previewing],
  );

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && started) togglePause(true);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [started, togglePause]);

  /* ---------- Reiniciar ---------- */

  const restart = () => {
    clearAll();
    Effects.clear();
    setRound((r) => r + 1);
    setBoard(createBoard(album, difficulty));
    setBackground(randomBackground(album));
    setStarted(false);
    setPaused(false);
    setPreviewing(mode === 'coracoes');
    setPreviewReveal(false);
    setElapsed(0);
    setTimeLeft(timeLimitFor(pairs));
    setLives(livesFor(pairs));
    setScore(0);
    setHints(hintsFor(settings));
    setHinted([]);
    setResult(null);
    setShowEnd(false);
  };

  const photos = [...new Set(board.deck)];

  return {
    board,
    round,
    background,
    pairs,
    started,
    paused,
    previewing,
    previewReveal,
    previewLeft,
    elapsed,
    timeLeft,
    lives,
    maxLives: livesFor(pairs),
    score,
    hints,
    hinted,
    result,
    showEnd,
    photos,
    flipCard,
    takeHint,
    togglePause,
    restart,
  };
};
