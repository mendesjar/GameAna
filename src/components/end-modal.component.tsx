import { CrownIcon, StarIcon } from '@phosphor-icons/react';
import { useEffect, useState, type ReactNode } from 'react';

import { Modal } from './modal.component';

export interface EndStat {
  label: string;
  value: ReactNode;
  wide?: boolean;
  /** Anima o número de 0 até este valor. */
  countTo?: number;
}

const CountUp = ({ to, run }: { to: number; run: boolean }) => {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!run) return setValue(0);
    let frame = 0;
    const start = performance.now() + 400;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / 900));
      setValue(Math.round(to * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to, run]);
  return <>{value}</>;
};

interface EndModalProps {
  open: boolean;
  lose?: boolean;
  icon: ReactNode;
  title: string;
  subtitle: string;
  stars?: number;
  newRecord?: boolean;
  stats: EndStat[];
  children: ReactNode;
}

export const EndModal = ({ open, lose, icon, title, subtitle, stars, newRecord, stats, children }: EndModalProps) => (
  <Modal open={open} panelClassName="text-center" label={title}>
    <div className={`end-icon ${lose ? 'lose' : ''}`}>{icon}</div>
    <h2 className="mt-2 font-pixel text-sm leading-relaxed text-plum">{title}</h2>
    <p className="mt-2 font-bold text-muted">{subtitle}</p>

    {stars !== undefined && (
      <div className="end-stars">
        {[1, 2, 3].map((n) => (
          <StarIcon key={n} weight="fill" className={n <= stars ? 'on' : ''} />
        ))}
      </div>
    )}

    {newRecord && (
      <div className="new-record">
        <CrownIcon weight="fill" /> Novo recorde!
      </div>
    )}

    <div className="end-stats">
      {stats.map((s) => (
        <div key={s.label} className={`end-stat ${s.wide ? 'wide' : ''}`}>
          <strong>{s.countTo !== undefined ? <CountUp to={s.countTo} run={open} /> : s.value}</strong>
          <span>{s.label}</span>
        </div>
      ))}
    </div>

    <div className="mt-6 grid grid-cols-2 gap-3">{children}</div>
  </Modal>
);
