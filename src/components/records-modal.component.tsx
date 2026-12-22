import { CrownIcon, GlobeIcon, HeartBreakIcon, TrashIcon, TrophyIcon, UsersIcon, XIcon } from '@phosphor-icons/react';
import { useMemo, useState } from 'react';

import { ALBUMS, DIFFICULTIES, MODES, formatTime } from '../game/config';
import { clearRecords, loadRecords } from '../game/storage';
import type { GameRecord, ModeKey } from '../game/types';
import { MODE_ICONS } from './mode-icons';
import { Modal } from './modal.component';

type Filter = 'all' | ModeKey;

const Stars = ({ value }: { value: number }) => (
  <>
    <span className="text-amber-400">{'★'.repeat(value)}</span>
    <span className="text-gray-300">{'★'.repeat(3 - value)}</span>
  </>
);

const RecordRow = ({ record: r, index, ranked }: { record: GameRecord; index: number; ranked: boolean }) => {
  const date = new Date(r.date).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  const meta = `${DIFFICULTIES[r.difficulty]?.label ?? ''} · ${ALBUMS[r.album]?.label ?? ''} · ${date}`;
  const ModeIcon = MODE_ICONS[r.mode];

  if (r.mode === 'duelo') {
    return (
      <li className="record-item" style={{ animationDelay: `${index * 40}ms` }}>
        <span className="record-rank">{r.online ? <GlobeIcon weight="bold" /> : <UsersIcon weight="bold" />}</span>
        <div className="min-w-0 flex-1">
          <div className="truncate font-extrabold">
            {r.nick} {r.scores?.[0]} x {r.scores?.[1]} {r.nick2}
          </div>
          <div className="text-xs text-muted">
            {r.online ? 'Online · ' : ''}
            {meta}
          </div>
        </div>
        <span className="flex items-center gap-1 text-sm font-extrabold whitespace-nowrap text-rose-600">
          {r.winner ? (
            <>
              <CrownIcon weight="fill" className="text-amber-400" /> {r.winner}
            </>
          ) : (
            'Empate'
          )}
        </span>
      </li>
    );
  }

  return (
    <li className="record-item" style={{ animationDelay: `${index * 40}ms` }}>
      <span className={`record-rank ${ranked ? 'medal' : ''}`}>{ranked ? index + 1 : <ModeIcon weight="bold" />}</span>
      <div className="min-w-0 flex-1">
        <div className="truncate font-extrabold">
          {r.nick}
          {!ranked && <span className="text-xs font-bold text-muted"> · {MODES[r.mode].label}</span>}
        </div>
        <div className="text-xs text-muted">
          {meta} · {formatTime(r.time)} · {r.moves} jogadas
        </div>
      </div>
      <div className="text-right whitespace-nowrap">
        <div className="font-black text-rose-600">{r.won ? r.score : '—'}</div>
        <div className="text-xs">
          {r.won ? <Stars value={r.stars ?? 0} /> : <span className="font-bold text-muted">perdeu</span>}
        </div>
      </div>
    </li>
  );
};

export const RecordsModal = ({ open, onClose }: { open: boolean; onClose: () => void }) => {
  const [filter, setFilter] = useState<Filter>('all');
  const [version, setVersion] = useState(0);

  // Recarrega sempre que o modal abre ou o histórico é apagado.
  const records = useMemo(() => (open ? loadRecords() : []), [open, version]);

  const solo = records.filter((r) => r.mode !== 'duelo');
  const wins = solo.filter((r) => r.won);
  const bestScore = wins.reduce((max, r) => Math.max(max, r.score ?? 0), 0);
  const ranked = filter !== 'all' && filter !== 'duelo';

  const list = (() => {
    if (filter === 'all') return [...records].sort((a, b) => b.date - a.date);
    if (filter === 'duelo') return records.filter((r) => r.mode === 'duelo').sort((a, b) => b.date - a.date);
    return records
      .filter((r) => r.mode === filter && r.won)
      .sort((a, b) => (b.score ?? 0) - (a.score ?? 0) || a.time - b.time);
  })().slice(0, 10);

  const filters: [Filter, string][] = [['all', 'Últimas'], ...Object.entries(MODES).map(([k, m]) => [k as Filter, m.label] as [Filter, string])];

  return (
    <Modal open={open} onClose={onClose} panelClassName="max-w-lg" label="Recordes">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-pixel text-xs text-plum">
          <TrophyIcon weight="fill" className="text-lg text-amber-400" /> Recordes
        </h2>
        <button className="btn btn-icon btn-soft" onClick={onClose} aria-label="Fechar">
          <XIcon weight="bold" />
        </button>
      </div>

      <div className="mb-4 grid grid-cols-3 gap-2">
        <div className="stat-box">
          <strong>{records.length}</strong>
          <span>Partidas</span>
        </div>
        <div className="stat-box">
          <strong>{wins.length}</strong>
          <span>Vitórias solo</span>
        </div>
        <div className="stat-box">
          <strong>{bestScore}</strong>
          <span>Melhor pontuação</span>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {filters.map(([key, label]) => (
          <button key={key} className="chip" aria-pressed={filter === key} onClick={() => setFilter(key)}>
            {label}
          </button>
        ))}
      </div>

      <ol className="flex flex-col gap-2">
        {list.length ? (
          list.map((r, i) => <RecordRow key={`${r.date}-${i}`} record={r} index={i} ranked={ranked} />)
        ) : (
          <li className="flex flex-col items-center gap-2 px-4 py-8 text-center font-bold text-muted">
            <HeartBreakIcon weight="bold" className="text-4xl text-rose-300" />
            Nenhuma partida por aqui ainda.
            <br />
            Bora jogar?
          </li>
        )}
      </ol>

      <button
        className="btn mt-5 w-full py-3 text-sm text-rose-600 hover:bg-rose-50"
        onClick={() => {
          if (confirm('Apagar todo o histórico de partidas?')) {
            clearRecords();
            setVersion((v) => v + 1);
          }
        }}
      >
        <TrashIcon weight="bold" /> Apagar histórico
      </button>
    </Modal>
  );
};
