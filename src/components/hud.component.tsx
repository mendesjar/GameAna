import { useEffect, useRef, type ReactNode } from 'react';

import type { PlayerIndex } from '../game/types';

/** Reaplica a animação de "pulo" sempre que `bumpKey` muda. */
const useBump = <T extends HTMLElement>(bumpKey: unknown) => {
  const ref = useRef<T>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const el = ref.current;
    if (!el) return;
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
  }, [bumpKey]);
  return ref;
};

interface StatProps {
  icon: ReactNode;
  value: ReactNode;
  title: string;
  className?: string;
  bumpKey?: unknown;
}

export const Stat = ({ icon, value, title, className = '', bumpKey }: StatProps) => {
  const ref = useBump<HTMLDivElement>(bumpKey);
  return (
    <div ref={ref} className={`stat ${className}`} title={title}>
      {icon}
      <span>{value}</span>
    </div>
  );
};

interface IconButtonProps {
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  children: ReactNode;
  badge?: ReactNode;
}

export const IconButton = ({ label, onClick, disabled, children, badge }: IconButtonProps) => (
  <button
    type="button"
    className="btn btn-icon btn-soft"
    title={label}
    aria-label={label}
    onClick={onClick}
    disabled={disabled}
  >
    {children}
    {badge !== undefined && <span className="badge">{badge}</span>}
  </button>
);

export const PlayerBadge = ({ name, subtitle }: { name: string; subtitle: string }) => (
  <div className="hud-player">
    <span className="avatar">{name.charAt(0).toUpperCase()}</span>
    <div className="min-w-0">
      <div className="truncate text-base leading-tight font-black">{name}</div>
      <div className="text-xs font-bold text-plum/80">{subtitle}</div>
    </div>
  </div>
);

interface DuelScoresProps {
  names: [string, string];
  scores: [number, number];
  turn: PlayerIndex;
  active: boolean;
  me?: PlayerIndex | null;
  offline?: PlayerIndex | null;
}

export const DuelScores = ({ names, scores, turn, active, me = null, offline = null }: DuelScoresProps) => (
  <div className="hud-player gap-2">
    {([0, 1] as const).map((p) => (
      <div
        key={p}
        className={`duel-player ${p === 1 ? 'p2' : ''} ${active && turn === p ? 'active' : ''} ${offline === p ? 'offline' : ''}`}
      >
        <span className="duel-name">
          {names[p]}
          {me === p && <span className="ml-1 text-xs font-bold text-muted max-[480px]:hidden">(você)</span>}
        </span>
        <strong className="duel-score">{scores[p]}</strong>
      </div>
    ))}
  </div>
);

export const Progress = ({ value }: { value: number }) => (
  <div className="progress" aria-hidden="true">
    <div className="progress-bar" style={{ width: `${Math.round(value * 100)}%` }} />
  </div>
);
