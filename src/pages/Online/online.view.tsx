import {
  ArrowCounterClockwiseIcon,
  CardsIcon,
  CheckIcon,
  ClockIcon,
  CopyIcon,
  CrownIcon,
  EyeIcon,
  HandTapIcon,
  HandshakeIcon,
  HeartBreakIcon,
  HeartIcon,
  HouseIcon,
  ImagesIcon,
  LinkIcon,
  SpeakerHighIcon,
  SpeakerSlashIcon,
  UserIcon,
} from '@phosphor-icons/react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useParams } from 'react-router';

import { Board, DuelScores, EndModal, GameLayout, IconButton, Lightbox, Progress, Stat } from '../../components';
import { DIFFICULTIES, MATCH_DELAY, MISS_DELAY, formatTime, randomBackground } from '../../game/config';
import { flip, isFinished, isPairMatch, isPairPending, matchedPairs, pairCount, resolve, winnerOf } from '../../game/rules';
import { addRecord, loadSettings, saveSettings } from '../../game/storage';
import { useBoardFeedback } from '../../hooks/use-board-feedback';
import { useSoundEnabled } from '../../hooks/use-sound-enabled';
import { Effects } from '../../lib/effects';
import { Sound } from '../../lib/sound';
import { rematch } from '../../online/room';
import { createRoomId, useOnlineGame, type OnlineStatus } from '../../online/use-online-game';
import { useTabAlert } from '../../online/use-tab-alert';

/** Se o jogador da vez some, o outro resolve o par depois deste tempo extra. */
const FALLBACK_RESOLVE_MS = 2500;

const STATUS: Record<OnlineStatus, { label: string; dot: string }> = {
  connecting: { label: 'Conectando…', dot: 'bg-gray-400 pulse' },
  waiting: { label: 'Aguardando oponente', dot: 'bg-amber-400 pulse' },
  connected: { label: 'Oponente conectado', dot: 'bg-emerald-400' },
  reconnecting: { label: 'Reconectando…', dot: 'bg-amber-400 pulse' },
  error: { label: 'Falha na conexão', dot: 'bg-rose-600' },
};

const useNow = (active: boolean) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
};

const OnlineGame = ({ roomId, nick }: { roomId: string; nick: string }) => {
  const [settings] = useState(loadSettings);
  const { room, roomRef, update, me, role, status, error, spectators, playersOnline } = useOnlineGame(roomId, {
    nick,
    album: settings.album,
    difficulty: settings.difficulty,
  });
  const { board } = room;
  const [soundOn, toggleSound] = useSoundEnabled();
  const [copied, setCopied] = useState(false);
  const [showEnd, setShowEnd] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);
  const [galleryPhotos, setGalleryPhotos] = useState<string[]>([]);

  const link = `${window.location.origin}/online/${roomId}`;
  const isSpectator = role === 'spectator';
  const connected = status === 'connected';
  const opponentJoined = room.players[0] !== null && room.players[1] !== null;
  const names = useMemo<[string, string]>(
    () => [room.players[0] ?? 'Jogador 1', room.players[1] ?? 'Aguardando…'],
    [room.players],
  );
  const finished = isFinished(board);
  const myTurn = !isSpectator && me !== null && board.turn === me;
  const opponentOnline = connected && playersOnline;
  const canPlay = opponentOnline && myTurn && !finished;
  const opponent = me === null ? null : ((1 - me) as 0 | 1);
  const background = useMemo(() => randomBackground(room.album), [room.album]);
  const pairs = pairCount(board);

  useBoardFeedback(board, { names, me });
  useTabAlert(`${room.round}-${board.moves}-${board.turn}`, myTurn && !finished && opponentJoined ? 'Sua vez! ♥' : null);

  /* ---------- Jogadas ---------- */

  const onCardClick = (index: number) => {
    if (board.foundBy[index] !== null) {
      setGalleryPhotos([...new Set(board.deck.filter((_, i) => board.foundBy[i] !== null))]);
      setLightboxPhoto(board.deck[index]);
      return;
    }
    if (!canPlay || me === null) return;
    const next = flip(board, index, me);
    if (next) update({ ...room, board: next, startedAt: room.startedAt ?? Date.now() });
  };

  // Quem jogou resolve o par; o outro só resolve se o primeiro sumir.
  const pendingKey = isPairPending(board) ? `${room.round}-${board.moves}` : '';
  useEffect(() => {
    if (!pendingKey || isSpectator || me === null) return;
    const current = roomRef.current.state;
    const delay =
      (isPairMatch(current.board) ? MATCH_DELAY : MISS_DELAY) + (current.board.turn === me ? 0 : FALLBACK_RESOLVE_MS);
    const id = setTimeout(() => {
      const latest = roomRef.current.state;
      if (`${latest.round}-${latest.board.moves}` !== pendingKey || !isPairPending(latest.board)) return;
      const resolved = resolve(latest.board, true);
      update({ ...latest, board: resolved, finishedAt: isFinished(resolved) ? Date.now() : null });
    }, delay);
    return () => clearTimeout(id);
  }, [pendingKey, isSpectator, me, roomRef, update]);

  /* ---------- Fim da rodada ---------- */

  const recordedRound = useRef<number | null>(null);
  useEffect(() => {
    if (!finished) {
      setShowEnd(false);
      return;
    }
    if (recordedRound.current === room.round) return;
    recordedRound.current = room.round;

    const winner = winnerOf(board);
    Sound.play(winner === null || winner === me || isSpectator ? 'win' : 'lose');
    if (winner === null || winner === me || isSpectator) Effects.confetti();

    if (!isSpectator && room.players[0] && room.players[1]) {
      addRecord({
        nick: room.players[0],
        nick2: room.players[1],
        mode: 'duelo',
        online: true,
        album: room.album,
        difficulty: room.difficulty,
        pairs,
        time: room.startedAt ? Math.round(((room.finishedAt ?? Date.now()) - room.startedAt) / 1000) : 0,
        moves: board.moves,
        scores: board.scores,
        winner: winner === null ? null : room.players[winner],
        won: winner === me,
        date: Date.now(),
      });
    }
    const id = setTimeout(() => setShowEnd(true), 1100);
    return () => clearTimeout(id);
  }, [finished, room.round]);

  // Avisa quando o oponente entra.
  const wasOnline = useRef(false);
  useEffect(() => {
    if (opponentOnline && !wasOnline.current && opponentJoined && !isSpectator && opponent !== null) {
      Sound.play('join');
      Effects.banner(`${names[opponent]} entrou!`);
    }
    wasOnline.current = opponentOnline;
  }, [opponentOnline, opponentJoined, isSpectator, opponent, names]);

  /* ---------- Tempo ---------- */

  const now = useNow(!!room.startedAt && !finished);
  const elapsed = room.startedAt ? Math.max(0, ((room.finishedAt ?? now) - room.startedAt) / 1000) : 0;

  /* ---------- Convite ---------- */

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      window.prompt('Copie o link da sala:', link);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const { label, dot } = isSpectator
    ? connected
      ? playersOnline
        ? { label: 'Assistindo ao vivo', dot: 'bg-emerald-400' }
        : { label: 'Aguardando os jogadores', dot: 'bg-amber-400 pulse' }
      : STATUS[status]
    : STATUS[status];

  const notStarted = board.moves === 0 && matchedPairs(board) === 0 && room.round === 0;
  const showRoomPanel = !isSpectator && (!opponentJoined || (!opponentOnline && notStarted) || status === 'error');

  /* ---------- Dica de rodapé ---------- */

  let tip: string | null = null;
  if (!finished && opponentJoined) {
    if (!opponentOnline && !isSpectator) tip = 'Oponente desconectado. Aguardando voltar…';
    else if (isSpectator) tip = `Vez de ${names[board.turn]}`;
    else tip = myTurn ? 'Sua vez!' : `Vez de ${names[board.turn]}…`;
  }

  /* ---------- Modal de fim ---------- */

  const winner = finished ? winnerOf(board) : null;
  const endTitle =
    winner === null ? 'Empate!' : isSpectator ? `${names[winner]} venceu!` : winner === me ? 'Você venceu!' : `${names[winner]} venceu!`;
  const endSubtitle =
    winner === null ? 'Vocês são um ótimo time.' : winner === me ? 'Que memória, hein?' : isSpectator ? 'Que partida!' : 'Fica pra revanche, amor!';

  const hud = (
    <>
      <DuelScores
        names={names}
        scores={board.scores}
        turn={board.turn}
        active={opponentJoined && !finished}
        me={me}
        offline={opponentJoined && !opponentOnline && !isSpectator ? opponent : null}
      />

      <div className="hud-stats">
        <div className="stat" title={label}>
          <span className={`status-dot ${dot}`} />
          <span className="max-[480px]:hidden">{label}</span>
        </div>
        {spectators > 0 && <Stat icon={<EyeIcon weight="bold" />} value={spectators} title="Pessoas assistindo" />}
        <Stat icon={<ClockIcon weight="bold" />} value={formatTime(elapsed)} title="Tempo" />
        <Stat icon={<HandTapIcon weight="bold" />} value={board.moves} title="Jogadas" bumpKey={board.moves} />
        <Stat
          icon={<CardsIcon weight="fill" />}
          value={`${matchedPairs(board)}/${pairs}`}
          title="Pares encontrados"
          bumpKey={matchedPairs(board)}
        />
      </div>

      <div className="hud-actions">
        <IconButton label={copied ? 'Link copiado!' : 'Copiar link da sala'} onClick={copy}>
          {copied ? <CheckIcon weight="bold" /> : <LinkIcon weight="bold" />}
        </IconButton>
        <IconButton label="Som" onClick={toggleSound}>
          {soundOn ? <SpeakerHighIcon weight="bold" /> : <SpeakerSlashIcon weight="bold" />}
        </IconButton>
        <Link to="/" className="btn btn-icon btn-soft" title="Sair da sala" aria-label="Sair da sala">
          <HouseIcon weight="bold" />
        </Link>
      </div>
    </>
  );

  return (
    <GameLayout
      background={background}
      hud={hud}
      progress={<Progress value={matchedPairs(board) / pairs} />}
      overlays={
        <>
          {showRoomPanel && (
            <div className="room-panel">
              <section className="glass rise-in flex w-full max-w-md flex-col gap-4 rounded-[1.75rem] p-6 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-extrabold">
                    <span className={`status-dot ${dot}`} />
                    {label}
                  </span>
                  <span className="text-xs font-bold text-muted">
                    {DIFFICULTIES[room.difficulty].label} · {pairs} pares
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3">
                  <span className="text-xs font-bold text-muted">Código da sala</span>
                  <span className="room-code select-all">{roomId}</span>
                </div>

                <p className="leading-relaxed font-semibold text-plum">
                  Envie o código ou o link para quem vai jogar com você. Assim que a pessoa entrar, o duelo começa.
                </p>

                <div className="flex items-center gap-2">
                  <code className="min-w-0 flex-1 truncate rounded-xl bg-white px-3 py-2.5 text-xs text-plum">{link}</code>
                  <button className="btn btn-primary px-4 py-2.5" onClick={copy}>
                    {copied ? <CheckIcon weight="bold" /> : <CopyIcon weight="bold" />}
                    {copied ? 'Copiado!' : 'Copiar'}
                  </button>
                </div>

                {error && <p className="font-bold text-rose-600">{error}</p>}
                <div className="flex gap-2">
                  {status === 'error' && (
                    <button className="btn btn-soft flex-1 py-2.5" onClick={() => window.location.reload()}>
                      Tentar de novo
                    </button>
                  )}
                  <Link to="/" className="btn btn-soft flex-1 py-2.5">
                    <HouseIcon weight="bold" /> Voltar ao menu
                  </Link>
                </div>
              </section>
            </div>
          )}

          {finished && (
            <EndModal
              open={showEnd}
              lose={!isSpectator && winner !== null && winner !== me}
              icon={
                winner === null ? (
                  <HandshakeIcon weight="fill" />
                ) : !isSpectator && winner !== me ? (
                  <HeartBreakIcon weight="fill" />
                ) : (
                  <CrownIcon weight="fill" />
                )
              }
              title={endTitle}
              subtitle={endSubtitle}
              stats={[
                { label: names[0], value: board.scores[0] },
                { label: names[1], value: board.scores[1] },
                { label: 'Tempo', value: formatTime(elapsed) },
                { label: 'Jogadas', value: board.moves },
              ]}
            >
              {!isSpectator && (
                <button
                  className="btn btn-primary col-span-2 py-3"
                  disabled={!opponentOnline}
                  title={opponentOnline ? undefined : 'O oponente precisa estar conectado'}
                  onClick={() => update(rematch(roomRef.current.state))}
                >
                  <ArrowCounterClockwiseIcon weight="bold" /> Revanche
                </button>
              )}
              <button
                className="btn btn-soft py-3"
                onClick={() => {
                  const photos = [...new Set(board.deck)];
                  setGalleryPhotos(photos);
                  setLightboxPhoto(photos[0]);
                }}
              >
                <ImagesIcon weight="bold" /> Ver fotos
              </button>
              <Link to="/" className="btn btn-soft py-3">
                <HouseIcon weight="bold" /> Menu
              </Link>
            </EndModal>
          )}

          <Lightbox photos={galleryPhotos} start={lightboxPhoto} onClose={() => setLightboxPhoto(null)} />
        </>
      }
    >
      <Board
        board={board}
        dealKey={`${room.round}-${board.deck.join('|')}`}
        onCardClick={onCardClick}
        waiting={!canPlay}
        won={finished}
        twoPlayers
        tip={
          tip ? (
            <>
              {tip} <HeartIcon weight="fill" />
            </>
          ) : null
        }
      />
    </GameLayout>
  );
};

/** Quem abre o link sem ter um nick ainda escolhe um antes de entrar. */
const NickGate = ({ onReady }: { onReady: (nick: string) => void }) => {
  const [nick, setNick] = useState('');
  const ok = nick.trim().length > 2;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!ok) return;
    saveSettings({ ...loadSettings(), nick: nick.trim() });
    onReady(nick.trim());
  };
  return (
    <div className="home-bg grid place-items-center p-4">
      <form className="glass rise-in flex w-full max-w-sm flex-col gap-4 rounded-[1.75rem] p-6" onSubmit={submit}>
        <h1 className="font-pixel text-xs leading-relaxed text-plum">Entrar na sala</h1>
        <label htmlFor="gate-nick" className="field-label">
          Seu nick
        </label>
        <div className="input-wrap">
          <UserIcon weight="bold" />
          <input
            id="gate-nick"
            className="text-input"
            autoFocus
            maxLength={16}
            spellCheck={false}
            autoComplete="off"
            placeholder="Seu nick, amor..."
            value={nick}
            onChange={(e) => setNick(e.target.value)}
          />
        </div>
        <button type="submit" className="btn btn-primary py-3" disabled={!ok}>
          Entrar
        </button>
      </form>
    </div>
  );
};

const OnlineView = () => {
  const { roomId } = useParams();
  const [nick, setNick] = useState(() => loadSettings().nick);
  if (!roomId) return <Navigate to={`/online/${createRoomId()}`} replace />;
  if (!nick) return <NickGate onReady={setNick} />;
  return <OnlineGame key={roomId} roomId={roomId} nick={nick} />;
};

export default OnlineView;
