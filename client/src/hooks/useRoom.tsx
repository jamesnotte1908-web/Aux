import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Ack, ClientState, Settings } from '@shared/types';
import { randomName } from '@shared/engine/names';
import { getPlayerId, storedName, storedRoom } from '../lib/storage';
import { useSocket } from './useSocket';

export interface Toast {
  id: number;
  text: string;
  tone: 'error' | 'info';
}

type JoinResult = { ok: true } | { ok: false; error: string; reason?: string };

interface RoomCtx {
  state: ClientState | null;
  playerId: string;
  toasts: Toast[];
  notice: string | null;
  setNotice: (n: string | null) => void;
  toast: (text: string, tone?: Toast['tone']) => void;
  create: (settings: Settings, name: string, bots?: number, isPublic?: boolean) => Promise<{ ok: true; code: string } | { ok: false; error: string }>;
  /** Join a random open game (or open one others get matched into). */
  quickPlay: () => Promise<{ ok: true; code: string } | { ok: false; error: string }>;
  join: (code: string, name?: string) => Promise<JoinResult>;
  leave: () => void;
  send: (event: string, payload?: unknown) => Promise<boolean>;
}

const Ctx = createContext<RoomCtx | null>(null);

function emitAck<T>(socket: ReturnType<typeof useSocket>['socket'], event: string, payload: unknown): Promise<Ack<T>> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve({ ok: false, error: 'The server took too long to answer' }), 8000);
    socket.emit(event, payload ?? {}, (res: Ack<T>) => {
      clearTimeout(timer);
      resolve(res);
    });
  });
}

export function RoomProvider({ children }: { children: ReactNode }) {
  const { socket } = useSocket();
  const [state, setState] = useState<ClientState | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const playerId = getPlayerId();
  /** Code of the room we are (or want to be) in; used to rejoin after reconnects. */
  const activeCode = useRef<string | null>(null);
  /** Room we just left: late updates from it must not pull us back in. */
  const leftCode = useRef<string | null>(null);

  const toast = useCallback((text: string, tone: Toast['tone'] = 'error') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);

  useEffect(() => {
    const onState = (s: ClientState) => {
      if (s.code === leftCode.current) return;
      activeCode.current = s.code;
      setState(s);
    };
    const onKicked = () => {
      activeCode.current = null;
      storedRoom.set(null);
      setState(null);
      setNotice('You were removed from the room.');
    };
    const onConnect = () => {
      const code = activeCode.current;
      if (!code) return;
      // Send our name too: if our seat expired while the phone slept, we can still get back into the lobby.
      const name = storedName.get() || undefined;
      void emitAck(socket, 'room:join', { code, playerId, name }).then((res) => {
        if (!res.ok) {
          activeCode.current = null;
          storedRoom.set(null);
          setState(null);
          setNotice(res.error);
        }
      });
    };
    socket.on('room:state', onState);
    socket.on('room:kicked', onKicked);
    socket.on('connect', onConnect);
    return () => {
      socket.off('room:state', onState);
      socket.off('room:kicked', onKicked);
      socket.off('connect', onConnect);
    };
  }, [socket, playerId]);

  /** Leave the room we are in (if any). Only explicit actions call this, never closing or reloading the page. */
  const leaveCurrent = useCallback(() => {
    if (!activeCode.current && !storedRoom.get()) return;
    socket.emit('room:leave', {}, () => {});
    leftCode.current = activeCode.current;
    activeCode.current = null;
    storedRoom.set(null);
    setState(null);
  }, [socket]);
  const leave = leaveCurrent;

  const create = useCallback<RoomCtx['create']>(
    async (settings, name, bots = 0, isPublic = false) => {
      storedName.set(name);
      leaveCurrent();
      leftCode.current = null;
      const res = await emitAck<{ code: string }>(socket, 'room:create', { playerId, name, settings, bots, isPublic });
      if (!res.ok) return { ok: false, error: res.error };
      activeCode.current = res.code;
      storedRoom.set(res.code);
      return { ok: true, code: res.code };
    },
    [socket, playerId, leaveCurrent],
  );

  const quickPlay = useCallback<RoomCtx['quickPlay']>(async () => {
    leaveCurrent();
    leftCode.current = null;
    const name = storedName.get() || randomName();
    storedName.set(name);
    const res = await emitAck<{ code: string }>(socket, 'room:quick', { playerId, name });
    if (!res.ok) return { ok: false, error: res.error };
    activeCode.current = res.code;
    storedRoom.set(res.code);
    return { ok: true, code: res.code };
  }, [socket, playerId, leaveCurrent]);

  const join = useCallback<RoomCtx['join']>(
    async (code, name) => {
      if (name) storedName.set(name);
      if (activeCode.current && activeCode.current !== code) leaveCurrent();
      if (leftCode.current === code) leftCode.current = null;
      const res = await emitAck<{ code: string }>(socket, 'room:join', { code, playerId, name });
      if (!res.ok) {
        if (res.reason !== 'name_required' && storedRoom.get() === code) storedRoom.set(null);
        return { ok: false, error: res.error, reason: res.reason };
      }
      activeCode.current = res.code;
      storedRoom.set(res.code);
      return { ok: true };
    },
    [socket, playerId, leaveCurrent],
  );


  const send = useCallback(
    async (event: string, payload?: unknown) => {
      const res = await emitAck(socket, event, payload);
      if (!res.ok) toast(res.error);
      return res.ok;
    },
    [socket, toast],
  );

  return (
    <Ctx.Provider value={{ state, playerId, toasts, notice, setNotice, toast, create, quickPlay, join, leave, send }}>
      {children}
    </Ctx.Provider>
  );
}

export function useRoom(): RoomCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useRoom outside RoomProvider');
  return ctx;
}
