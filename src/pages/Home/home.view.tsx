import { DeviceMobileIcon, GlobeIcon, HeartIcon, PlayIcon, SignInIcon, TrophyIcon, UserIcon, UserPlusIcon } from '@phosphor-icons/react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';

import { FloatingHearts, MODE_ICONS, RecordsModal } from '../../components';
import { ALBUMS, DIFFICULTIES, MODES, isDifficultyAllowed } from '../../game/config';
import { loadSettings, saveSettings } from '../../game/storage';
import type { AlbumKey, DifficultyKey, ModeKey, Settings } from '../../game/types';
import { Sound } from '../../lib/sound';
import { createRoomId, parseRoomCode } from '../../online/use-online-game';

type DuelWhere = 'local' | 'online';

const HomeView = () => {
  const navigate = useNavigate();
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [duelWhere, setDuelWhere] = useState<DuelWhere>('local');
  const [roomInput, setRoomInput] = useState('');
  const [recordsOpen, setRecordsOpen] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const [leaving, setLeaving] = useState(false);

  const { nick, nick2, mode, album, difficulty } = settings;
  const isDuel = mode === 'duelo';
  const isOnline = isDuel && duelWhere === 'online';
  const nickOk = nick.trim().length > 2;
  const nick2Ok = !isDuel || isOnline || nick2.trim().length > 2;
  const roomCode = parseRoomCode(roomInput);

  const set = (patch: Partial<Settings>) => {
    setSettings((s) => {
      const next = { ...s, ...patch };
      if (!isDifficultyAllowed(next.album, next.difficulty)) next.difficulty = 'dificil';
      return next;
    });
  };

  const choose = (patch: Partial<Settings>) => {
    Sound.play('flip');
    set(patch);
  };

  const go = (path: string) => {
    if (!nickOk || !nick2Ok) {
      setShakeKey((k) => k + 1);
      return;
    }
    saveSettings({ ...settings, nick: nick.trim(), nick2: nick2.trim() });
    Sound.play('match');
    setLeaving(true);
    setTimeout(() => navigate(path), 280);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    go(isOnline ? `/online/${createRoomId()}` : '/jogar');
  };

  return (
    <div className="home-bg">
      <FloatingHearts />

      <main className="home-main">
        <form
          className="home-form glass rise-in"
          style={leaving ? { transition: 'transform .3s ease, opacity .3s ease', transform: 'scale(.95)', opacity: 0 } : undefined}
          onSubmit={onSubmit}
          noValidate
        >
          <header className="area-head flex flex-col items-center text-center">
            <div className="logo-wrap">
              <img src="/images/brain.png" alt="" className="logo-img heartbeat" />
            </div>
            <div className="flex flex-col gap-1">
              <h1 className="home-title font-pixel text-plum">Jogo da memória</h1>
              <p className="flex items-center justify-center gap-1 font-extrabold text-rose-600 max-[759px]:justify-start">
                pra Ana Claudinha <HeartIcon weight="fill" />
              </p>
            </div>
          </header>

          <section key={shakeKey} className={`area-nick flex flex-col gap-2 ${shakeKey ? 'shake' : ''}`}>
            <label htmlFor="nick" className="field-label">
              Quem vai jogar?
            </label>
            <div className="input-wrap">
              <UserIcon weight="bold" />
              <input
                id="nick"
                className="text-input"
                spellCheck={false}
                autoComplete="off"
                maxLength={16}
                placeholder={isDuel && !isOnline ? 'Nick do jogador 1...' : 'Seu nick, amor...'}
                value={nick}
                onChange={(e) => set({ nick: e.target.value })}
              />
            </div>
            {isDuel && !isOnline && (
              <div className="input-wrap reveal">
                <UserPlusIcon weight="bold" />
                <input
                  id="nick2"
                  className="text-input"
                  spellCheck={false}
                  autoComplete="off"
                  maxLength={16}
                  placeholder="Nick do jogador 2..."
                  value={nick2}
                  onChange={(e) => set({ nick2: e.target.value })}
                />
              </div>
            )}
          </section>

          <div className="area-options flex flex-col">
            <section className="flex flex-col gap-2">
              <span className="field-label">Modo de jogo</span>
              <div className="mode-grid" role="radiogroup" aria-label="Modo de jogo">
                {(Object.keys(MODES) as ModeKey[]).map((key) => {
                  const Icon = MODE_ICONS[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      role="radio"
                      className="mode-tile"
                      aria-checked={mode === key}
                      onClick={() => choose({ mode: key })}
                    >
                      <Icon weight="bold" />
                      <strong>{MODES[key].label}</strong>
                      <small>{MODES[key].desc}</small>
                    </button>
                  );
                })}
              </div>
              <p className="mode-desc">{MODES[mode].desc}</p>

              {isDuel && (
                <div className="segmented reveal" role="radiogroup" aria-label="Onde jogar o duelo">
                  <button type="button" role="radio" aria-checked={duelWhere === 'local'} onClick={() => setDuelWhere('local')}>
                    <span className="inline-flex items-center gap-1">
                      <DeviceMobileIcon weight="bold" /> Mesmo aparelho
                    </span>
                  </button>
                  <button type="button" role="radio" aria-checked={duelWhere === 'online'} onClick={() => setDuelWhere('online')}>
                    <span className="inline-flex items-center gap-1">
                      <GlobeIcon weight="bold" /> Online
                    </span>
                  </button>
                </div>
              )}
            </section>

            <section className="flex flex-col gap-2">
              <span className="field-label">Álbum</span>
              <div className="segmented" role="radiogroup" aria-label="Álbum">
                {(Object.keys(ALBUMS) as AlbumKey[]).map((key) => (
                  <button key={key} type="button" role="radio" aria-checked={album === key} onClick={() => choose({ album: key })}>
                    {ALBUMS[key].label}
                    <small>{ALBUMS[key].photos.length} fotos</small>
                  </button>
                ))}
              </div>
            </section>

            <section className="flex flex-col gap-2">
              <span className="field-label">Dificuldade</span>
              <div className="segmented" role="radiogroup" aria-label="Dificuldade">
                {(Object.keys(DIFFICULTIES) as DifficultyKey[]).map((key) => {
                  const allowed = isDifficultyAllowed(album, key);
                  return (
                    <button
                      key={key}
                      type="button"
                      role="radio"
                      aria-checked={difficulty === key}
                      disabled={!allowed}
                      title={allowed ? undefined : 'Disponível com o álbum “Os dois”'}
                      onClick={() => choose({ difficulty: key })}
                    >
                      {DIFFICULTIES[key].label}
                      <small>{DIFFICULTIES[key].pairs} pares</small>
                    </button>
                  );
                })}
              </div>
              <p className="difficulty-hint text-xs text-plum/70">
                {isOnline
                  ? 'Na sala online vale o álbum e a dificuldade de quem criou a sala.'
                  : album === 'MIX'
                    ? 'Com os dois álbuns as fotos são sorteadas a cada partida.'
                    : 'Dica: escolha “Os dois” para liberar o nível Mestre (15 pares).'}
              </p>
            </section>
          </div>

          <div className="area-actions flex flex-col gap-3">
            <div className="flex gap-3">
              <button type="submit" className="play-button btn btn-primary flex-1 text-lg" disabled={!nickOk || !nick2Ok}>
                {isOnline ? (
                  <>
                    <GlobeIcon weight="bold" /> CRIAR SALA
                  </>
                ) : (
                  <>
                    <PlayIcon weight="fill" /> JOGAR
                  </>
                )}
              </button>
              <button
                type="button"
                className="btn btn-soft w-16"
                title="Recordes e histórico"
                aria-label="Recordes e histórico"
                onClick={() => setRecordsOpen(true)}
              >
                <TrophyIcon weight="bold" className="text-2xl" />
              </button>
            </div>

            {isOnline && (
              <div className="reveal flex gap-2">
                <div className="input-wrap flex-1">
                  <SignInIcon weight="bold" />
                  <input
                    className="text-input"
                    spellCheck={false}
                    autoComplete="off"
                    placeholder="Código ou link da sala"
                    value={roomInput}
                    onChange={(e) => setRoomInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        if (roomCode) go(`/online/${roomCode}`);
                      }
                    }}
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-soft px-4"
                  disabled={!roomCode || !nickOk}
                  onClick={() => roomCode && go(`/online/${roomCode}`)}
                >
                  Entrar
                </button>
              </div>
            )}
          </div>
        </form>
      </main>

      <RecordsModal open={recordsOpen} onClose={() => setRecordsOpen(false)} />
    </div>
  );
};

export default HomeView;
