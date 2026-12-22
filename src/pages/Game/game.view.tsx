import {
  ArrowCounterClockwiseIcon,
  CardsIcon,
  ClockIcon,
  CoffeeIcon,
  CrownIcon,
  HandTapIcon,
  HandshakeIcon,
  HeartBreakIcon,
  HeartIcon,
  HouseIcon,
  ImagesIcon,
  LightbulbIcon,
  PauseIcon,
  PlayIcon,
  SpeakerHighIcon,
  SpeakerSlashIcon,
  StarIcon,
} from '@phosphor-icons/react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, Navigate } from 'react-router';

import {
  Board,
  DuelScores,
  EndModal,
  GameLayout,
  IconButton,
  Lightbox,
  Modal,
  PlayerBadge,
  Progress,
  Stat,
  type EndStat,
} from '../../components';
import { DIFFICULTIES, MODES, formatTime } from '../../game/config';
import { matchedPairs } from '../../game/rules';
import { loadSettings } from '../../game/storage';
import type { Settings } from '../../game/types';
import { useBoardFeedback } from '../../hooks/use-board-feedback';
import { useLocalGame } from '../../hooks/use-local-game';
import { useSoundEnabled } from '../../hooks/use-sound-enabled';

const LocalGame = ({ settings }: { settings: Settings }) => {
  const game = useLocalGame(settings);
  const { board, result } = game;
  const { mode } = settings;
  const isDuel = mode === 'duelo';
  const names = useMemo<[string, string]>(() => [settings.nick, settings.nick2], [settings.nick, settings.nick2]);
  const [soundOn, toggleSound] = useSoundEnabled();
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);
  const [galleryPhotos, setGalleryPhotos] = useState<string[]>([]);

  useBoardFeedback(board, { names: isDuel ? names : null });

  const foundPhotos = [...new Set(board.deck.filter((_, i) => board.foundBy[i] !== null))];

  const onCardClick = (index: number) => {
    if (board.foundBy[index] !== null) {
      if (!board.open.length || result) {
        setGalleryPhotos(foundPhotos);
        setLightboxPhoto(board.deck[index]);
      }
      return;
    }
    game.flipCard(index);
  };

  // Atalhos: P/Esc pausa, H pede dica.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (lightboxPhoto) return;
      const key = e.key.toLowerCase();
      if (key === 'p' || key === 'escape') game.togglePause();
      if (key === 'h' && !isDuel) game.takeHint();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const timeValue = mode === 'relogio' ? game.timeLeft : game.elapsed;
  const danger = mode === 'relogio' && game.started && game.timeLeft <= 10 && !result;
  const subtitle = `${MODES[mode].label} · ${DIFFICULTIES[settings.difficulty].label}`;

  const tip = isDuel
    ? !game.started && `${names[0]} começa!`
    : !game.started && mode !== 'coracoes' && 'Vire uma carta para começar';

  /* ---------- Modal de fim ---------- */

  let end: { icon: ReactNode; title: string; subtitle: string; lose?: boolean; stars?: number; newRecord?: boolean; stats: EndStat[] } | null = null;
  if (result?.kind === 'duel') {
    const winner = result.winner;
    end = {
      icon: winner === null ? <HandshakeIcon weight="fill" /> : <CrownIcon weight="fill" />,
      title: winner === null ? 'Empate!' : `${names[winner]} venceu!`,
      subtitle: winner === null ? 'Vocês são um ótimo time.' : 'Que memória, hein?',
      stats: [
        { label: names[0], value: board.scores[0] },
        { label: names[1], value: board.scores[1] },
        { label: 'Tempo', value: formatTime(game.elapsed) },
        { label: 'Jogadas', value: board.moves },
      ],
    };
  } else if (result?.kind === 'win') {
    end = {
      icon: <HeartIcon weight="fill" />,
      title: `Parabéns, ${settings.nick}!`,
      subtitle: 'Você achou todos os pares!',
      stars: result.stars,
      newRecord: result.newRecord,
      stats: [
        { label: 'Tempo', value: formatTime(game.elapsed) },
        { label: 'Jogadas', value: board.moves },
        { label: 'Maior combo', value: `x${board.maxCombo}` },
        { label: mode === 'coracoes' ? 'Bônus de corações' : 'Bônus de tempo', value: `+${result.bonus}` },
        { label: 'Pontuação final', value: result.finalScore, countTo: result.finalScore, wide: true },
      ],
    };
  } else if (result?.kind === 'lose') {
    end = {
      icon: <HeartBreakIcon weight="fill" />,
      title: 'Quase, amor!',
      subtitle: result.reason,
      lose: true,
      stats: [
        { label: 'Pares', value: `${matchedPairs(board)}/${game.pairs}` },
        { label: 'Jogadas', value: board.moves },
        { label: 'Pontos', value: game.score, wide: true },
      ],
    };
  }

  const hud = (
    <>
      {isDuel ? (
        <DuelScores names={names} scores={board.scores} turn={board.turn} active={!result} />
      ) : (
        <PlayerBadge name={settings.nick} subtitle={subtitle} />
      )}

      <div className="hud-stats">
        <Stat
          icon={<ClockIcon weight="bold" />}
          value={formatTime(timeValue)}
          title={mode === 'relogio' ? 'Tempo restante' : 'Tempo'}
          className={danger ? 'danger' : ''}
          bumpKey={mode === 'relogio' ? board.scores[0] : undefined}
        />
        <Stat icon={<HandTapIcon weight="bold" />} value={board.moves} title="Jogadas" bumpKey={board.moves} />
        <Stat
          icon={<CardsIcon weight="fill" />}
          value={`${matchedPairs(board)}/${game.pairs}`}
          title="Pares encontrados"
          bumpKey={matchedPairs(board)}
        />
        {mode === 'coracoes' && (
          <div className="stat stat-lives" title="Corações">
            {game.maxLives > 6 ? (
              <>
                <HeartIcon weight="fill" />
                <span>
                  {game.lives}/{game.maxLives}
                </span>
              </>
            ) : (
              Array.from({ length: game.maxLives }, (_, i) => (
                <HeartIcon
                  key={i}
                  weight="fill"
                  className={i >= game.lives ? `lost ${i === game.lives ? 'losing' : ''}` : ''}
                />
              ))
            )}
          </div>
        )}
        {!isDuel && <Stat icon={<StarIcon weight="fill" />} value={game.score} title="Pontos" bumpKey={game.score} />}
      </div>

      <div className="hud-actions">
        {!isDuel && (
          <IconButton label="Dica (H)" onClick={game.takeHint} disabled={game.hints <= 0 || !!result} badge={game.hints}>
            <LightbulbIcon weight="bold" />
          </IconButton>
        )}
        <IconButton label="Pausar (P)" onClick={() => game.togglePause()}>
          {game.paused ? <PlayIcon weight="bold" /> : <PauseIcon weight="bold" />}
        </IconButton>
        <IconButton label="Som" onClick={toggleSound}>
          {soundOn ? <SpeakerHighIcon weight="bold" /> : <SpeakerSlashIcon weight="bold" />}
        </IconButton>
        <IconButton label="Reiniciar" onClick={game.restart}>
          <ArrowCounterClockwiseIcon weight="bold" />
        </IconButton>
        <Link to="/" className="btn btn-icon btn-soft" title="Menu" aria-label="Voltar ao menu">
          <HouseIcon weight="bold" />
        </Link>
      </div>
    </>
  );

  return (
    <GameLayout
      background={game.background}
      hud={hud}
      progress={<Progress value={matchedPairs(board) / game.pairs} />}
      overlays={
        <>
          <div className={`preview-overlay ${game.previewReveal ? 'show' : ''}`} aria-live="polite">
            <div className="preview-box">
              <span className="font-pixel text-xs">Memorize!</span>
              <span key={game.previewLeft} className="preview-count font-pixel">
                {game.previewLeft}
              </span>
            </div>
          </div>

          <Modal open={game.paused} onClose={() => game.togglePause(false)} panelClassName="text-center" label="Pausado">
            <CoffeeIcon weight="fill" className="mx-auto text-5xl text-rose-400" />
            <h2 className="mt-3 mb-6 font-pixel text-sm text-plum">Pausado</h2>
            <div className="flex flex-col gap-3">
              <button className="btn btn-primary py-3" onClick={() => game.togglePause(false)}>
                <PlayIcon weight="fill" /> Continuar
              </button>
              <button className="btn btn-soft py-3" onClick={game.restart}>
                <ArrowCounterClockwiseIcon weight="bold" /> Reiniciar
              </button>
              <Link to="/" className="btn btn-soft py-3">
                <HouseIcon weight="bold" /> Menu
              </Link>
            </div>
          </Modal>

          {end && (
            <EndModal open={game.showEnd} {...end}>
              <button className="btn btn-primary col-span-2 py-3" onClick={game.restart}>
                <ArrowCounterClockwiseIcon weight="bold" /> Jogar de novo
              </button>
              <button
                className="btn btn-soft py-3"
                onClick={() => {
                  setGalleryPhotos(game.photos);
                  setLightboxPhoto(game.photos[0]);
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
        dealKey={game.round}
        onCardClick={onCardClick}
        revealAll={game.previewReveal || result?.kind === 'lose'}
        hinted={game.hinted}
        paused={game.paused}
        won={!!result && result.kind !== 'lose'}
        twoPlayers={isDuel}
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

const GameView = () => {
  const [settings] = useState(loadSettings);
  if (!settings.nick) return <Navigate to="/" replace />;
  if (settings.mode === 'duelo' && !settings.nick2) return <Navigate to="/" replace />;
  return <LocalGame settings={settings} />;
};

export default GameView;
