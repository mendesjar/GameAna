import { useCallback, useEffect, useRef, useState } from 'react';
import Peer, { type DataConnection } from 'peerjs';

import type { PlayerIndex } from '../game/types';
import { createRoom, withPlayerName, type RoomConfig, type RoomState } from './room';

export type OnlineStatus = 'connecting' | 'waiting' | 'connected' | 'reconnecting' | 'error';
export type OnlineRole = 'player' | 'spectator';

type Message =
  | {
      type: 'hello';
      clientId: string;
      role: OnlineRole | null;
      nick: string;
      seq: number;
      state: RoomState | null;
    }
  | {
      type: 'welcome';
      role: OnlineRole;
      player: PlayerIndex | null;
      hostId: string;
      seq: number;
      state: RoomState;
    }
  | { type: 'state'; seq: number; state: RoomState }
  | { type: 'presence'; spectators: number; playersOnline: boolean };

interface Snapshot {
  seq: number;
  state: RoomState;
}

interface Identity {
  player: PlayerIndex | null;
  role: OnlineRole | null;
  opponentId: string | null;
}

interface Saved extends Identity {
  snapshot: Snapshot | null;
}

const PEER_PREFIX = 'jogo-da-memoria-ana-';
const RETRY_MS = 2500;
const MAX_BACKOFF_MS = 15000;
const SIGNALING_ERRORS = ['network', 'server-error', 'socket-error', 'socket-closed', 'disconnected'];
const CLIENT_KEY = 'memoria-client-id';
const CONNECT_TIMEOUT_MS = 15000;
const PEER_OPTIONS = {
  config: {
    iceServers: [
      { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun2.l.google.com:19302'] },
      { urls: 'stun:stun.cloudflare.com:3478' },
      { urls: 'stun:global.stun.twilio.com:3478' },
    ],
  },
};

const storageKey = (roomId: string) => `memoria-online-${roomId}`;

const loadSaved = (roomId: string): Saved => {
  const empty: Saved = { player: null, role: null, opponentId: null, snapshot: null };
  try {
    const raw = sessionStorage.getItem(storageKey(roomId));
    return raw ? { ...empty, ...JSON.parse(raw) } : empty;
  } catch {
    return empty;
  }
};

const getClientId = () => {
  let id = sessionStorage.getItem(CLIENT_KEY);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(CLIENT_KEY, id);
  }
  return id;
};

export const createRoomId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) =>
    'abcdefghjkmnpqrstuvwxyz23456789'.charAt(n % 31),
  ).join('');

export const parseRoomCode = (input: string): string | null => {
  const text = input.trim().toLowerCase();
  const fromLink = text.match(/\/online\/([a-z0-9]+)/);
  const code = (fromLink ? fromLink[1] : text).replace(/[^a-z0-9]/g, '');
  return code.length >= 4 && code.length <= 32 ? code : null;
};

export const useOnlineGame = (roomId: string, config: RoomConfig) => {
  const saved = useRef(loadSaved(roomId));
  const clientId = useRef(getClientId());
  const nickRef = useRef(config.nick);
  const [snapshot, setSnapshot] = useState<Snapshot>(
    () => saved.current.snapshot ?? { seq: 0, state: createRoom(config) },
  );
  const [identity, setIdentity] = useState<Identity>({
    player: saved.current.player,
    role: saved.current.role,
    opponentId: saved.current.opponentId,
  });
  const [status, setStatus] = useState<OnlineStatus>('connecting');
  const [error, setError] = useState<string | null>(null);
  const [spectators, setSpectators] = useState(0);
  const [playersOnline, setPlayersOnline] = useState(false);

  const snapshotRef = useRef(snapshot);
  const identityRef = useRef(identity);
  const outboxRef = useRef<(message: Message) => void>(() => {});

  const commit = useCallback(
    (next: Snapshot, patch: Partial<Identity> = {}) => {
      const nextIdentity = { ...identityRef.current, ...patch };
      snapshotRef.current = next;
      identityRef.current = nextIdentity;
      setSnapshot(next);
      setIdentity(nextIdentity);
      try {
        sessionStorage.setItem(storageKey(roomId), JSON.stringify({ ...nextIdentity, snapshot: next }));
      } catch {
      }
    },
    [roomId],
  );

  useEffect(() => {
    let disposed = false;
    let peer: Peer | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    let connectTimer: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;

    const backoff = () => Math.min(RETRY_MS * 2 ** failures, MAX_BACKOFF_MS);

    const send = (conn: DataConnection | null | undefined, message: Message) => {
      if (conn?.open) conn.send(message);
    };

    const replacePeer = (next: Peer | null) => {
      const old = peer;
      peer = next;
      old?.destroy();
    };

    const retry = (delay = RETRY_MS) => {
      if (disposed) return;
      setStatus('reconnecting');
      setPlayersOnline(false);
      clearTimeout(retryTimer);
      retryTimer = setTimeout(start, delay);
    };

    const signalingDown = (detail: string) => {
      if (disposed) return;
      console.warn('[online] servidor de pareamento indisponível:', detail);
      setError(`Sem conexão com o servidor de pareamento (${detail}). Tentando de novo…`);
      const delay = backoff();
      failures += 1;
      retry(delay);
    };

    const keepSignaling = (p: Peer) => {
      clearTimeout(reconnectTimer);
      const delay = backoff();
      failures += 1;
      reconnectTimer = setTimeout(() => {
        if (disposed || p !== peer || p.destroyed || !p.disconnected) return;
        try {
          p.reconnect();
        } catch {
          retry();
        }
      }, delay);
    };

    const onSignalingBack = () => {
      failures = 0;
      clearTimeout(reconnectTimer);
      setError(null);
    };

    const isNewer = (seq: number) => seq > snapshotRef.current.seq;
    const bump = (state: RoomState): Snapshot => ({ seq: snapshotRef.current.seq + 1, state });

    const becomeHost = (hostPeer: Peer) => {
      const hostPlayer: PlayerIndex = identityRef.current.player ?? 0;
      const guestPlayer = (1 - hostPlayer) as PlayerIndex;
      const named = withPlayerName(snapshotRef.current.state, hostPlayer, nickRef.current);
      commit(named === snapshotRef.current.state ? snapshotRef.current : bump(named), {
        player: hostPlayer,
        role: 'player',
      });

      let playerConn: DataConnection | null = null;
      const audience = new Set<DataConnection>();

      const broadcast = (message: Message, except?: DataConnection) => {
        if (playerConn !== except) send(playerConn, message);
        audience.forEach((conn) => conn !== except && send(conn, message));
      };

      const publishPresence = () => {
        const online = !!playerConn?.open;
        setStatus(online ? 'connected' : 'waiting');
        setPlayersOnline(online);
        setSpectators(audience.size);
        broadcast({ type: 'presence', spectators: audience.size, playersOnline: online });
      };

      outboxRef.current = (message) => broadcast(message);
      onSignalingBack();
      publishPresence();

      hostPeer.on('connection', (conn) => {
        conn.on('data', (data) => {
          const msg = data as Message;

          if (msg.type === 'hello') {
            const { opponentId } = identityRef.current;
            const isPlayer = msg.role !== 'spectator' && (!opponentId || opponentId === msg.clientId);

            if (isPlayer) {
              if (playerConn && playerConn !== conn) playerConn.close();
              playerConn = conn;
              if (msg.state && isNewer(msg.seq)) commit({ seq: msg.seq, state: msg.state });
              const withGuest = withPlayerName(snapshotRef.current.state, guestPlayer, msg.nick);
              commit(withGuest === snapshotRef.current.state ? snapshotRef.current : bump(withGuest), {
                opponentId: msg.clientId,
              });
            } else {
              audience.add(conn);
            }

            const { seq, state } = snapshotRef.current;
            send(conn, {
              type: 'welcome',
              role: isPlayer ? 'player' : 'spectator',
              player: isPlayer ? guestPlayer : null,
              hostId: clientId.current,
              seq,
              state,
            });
            if (isPlayer) audience.forEach((a) => send(a, { type: 'state', seq, state }));
            publishPresence();
          }

          if (msg.type === 'state' && conn === playerConn) {
            if (isNewer(msg.seq)) {
              commit({ seq: msg.seq, state: msg.state });
              broadcast(msg, conn);
            } else {
              const official = bump(snapshotRef.current.state);
              commit(official);
              broadcast({ type: 'state', ...official });
            }
          }
        });

        conn.on('close', () => {
          if (disposed) return;
          if (conn === playerConn) playerConn = null;
          audience.delete(conn);
          publishPresence();
        });
        conn.on('error', () => conn.close());
      });

      hostPeer.on('open', () => {
        if (disposed || peer !== hostPeer) return;
        onSignalingBack();
        publishPresence();
      });

      hostPeer.on('disconnected', () => {
        if (disposed || peer !== hostPeer || hostPeer.destroyed) return;
        if (!playerConn?.open) {
          setStatus('reconnecting');
          setError('Reconectando ao servidor de pareamento…');
        }
        keepSignaling(hostPeer);
      });
    };

    const becomeGuest = () => {
      const guestPeer = new Peer(PEER_OPTIONS);
      replacePeer(guestPeer);
      let connected = false;

      guestPeer.once('open', () => {
        if (disposed || peer !== guestPeer) return;
        onSignalingBack();
        const conn = guestPeer.connect(PEER_PREFIX + roomId, { reliable: true });
        outboxRef.current = (message) => send(conn, message);
        clearTimeout(connectTimer);
        connectTimer = setTimeout(() => {
          if (disposed || peer !== guestPeer || conn.open) return;
          console.warn('[online] tempo esgotado conectando ao anfitrião');
          retry();
        }, CONNECT_TIMEOUT_MS);

        conn.on('open', () => {
          clearTimeout(connectTimer);
          connected = true;
          const { seq, state } = snapshotRef.current;
          const { role } = identityRef.current;
          send(conn, {
            type: 'hello',
            clientId: clientId.current,
            role,
            nick: nickRef.current,
            seq,
            state: seq > 0 && role !== 'spectator' ? state : null,
          });
        });

        conn.on('data', (data) => {
          const msg = data as Message;
          if (msg.type === 'welcome') {
            commit(
              { seq: msg.seq, state: msg.state },
              msg.role === 'player'
                ? { role: 'player', player: msg.player, opponentId: msg.hostId }
                : { role: 'spectator', player: null },
            );
            setStatus('connected');
          }
          if (msg.type === 'state' && isNewer(msg.seq)) commit({ seq: msg.seq, state: msg.state });
          if (msg.type === 'presence') {
            setSpectators(msg.spectators);
            setPlayersOnline(msg.playersOnline);
          }
        });

        conn.on('close', () => {
          if (!disposed && peer === guestPeer) retry();
        });
        conn.on('error', () => conn.close());
      });

      guestPeer.on('open', () => {
        if (!disposed && peer === guestPeer) onSignalingBack();
      });

      guestPeer.on('disconnected', () => {
        if (!disposed && peer === guestPeer && !guestPeer.destroyed) keepSignaling(guestPeer);
      });

      guestPeer.on('error', (err) => {
        if (disposed || peer !== guestPeer) return;
        if (err.type === 'peer-unavailable') retry();
        else if (SIGNALING_ERRORS.includes(err.type)) {
          if (!connected) signalingDown(`${err.type}: ${err.message}`);
        } else fail(err.type, err.message);
      });
    };

    const fail = (type: string, message = '') => {
      if (disposed) return;
      console.error('[online] erro de conexão:', type, message);
      setError(`Erro de conexão (${type}${message ? `: ${message}` : ''}).`);
      setStatus('error');
    };

    function start() {
      if (disposed) return;
      clearTimeout(reconnectTimer);
      outboxRef.current = () => {};

      if (identityRef.current.role === 'spectator') {
        becomeGuest();
        return;
      }

      const hostPeer = new Peer(PEER_PREFIX + roomId, PEER_OPTIONS);
      replacePeer(hostPeer);
      let registered = false;

      hostPeer.once('open', () => {
        if (disposed || peer !== hostPeer) return;
        registered = true;
        becomeHost(hostPeer);
      });
      hostPeer.on('error', (err) => {
        if (disposed || peer !== hostPeer) return;
        if (err.type === 'unavailable-id') {
          if (registered) retry();
          else becomeGuest();
        } else if (SIGNALING_ERRORS.includes(err.type)) {
          if (!registered) signalingDown(`${err.type}: ${err.message}`);
        } else if (err.type !== 'peer-unavailable') fail(err.type, err.message);
      });
    }

    const onVisible = () => {
      if (document.visibilityState !== 'visible' || disposed || !peer || peer.destroyed || !peer.disconnected) return;
      failures = 0;
      clearTimeout(reconnectTimer);
      try {
        peer.reconnect();
      } catch {
        retry();
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    retryTimer = setTimeout(start, 50);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisible);
      clearTimeout(connectTimer);
      clearTimeout(retryTimer);
      clearTimeout(reconnectTimer);
      outboxRef.current = () => {};
      replacePeer(null);
    };
  }, [roomId, commit]);

  const update = useCallback(
    (state: RoomState) => {
      if (identityRef.current.role !== 'player') return;
      const next = { seq: snapshotRef.current.seq + 1, state };
      commit(next);
      outboxRef.current({ type: 'state', ...next });
    },
    [commit],
  );

  return {
    room: snapshot.state,
    roomRef: snapshotRef,
    update,
    me: identity.player,
    role: identity.role,
    status,
    error,
    spectators,
    playersOnline,
  };
};
