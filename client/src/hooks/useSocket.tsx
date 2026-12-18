import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { io, type Socket } from 'socket.io-client';
import { SERVER_URL } from '../lib/config';
import { syncClock } from './useServerClock';

interface SocketCtx {
  socket: Socket;
  connected: boolean;
  /** true once the first connection succeeded (used to avoid a banner flash on load). */
  everConnected: boolean;
}

const Ctx = createContext<SocketCtx | null>(null);

export function SocketProvider({ children }: { children: ReactNode }) {
  const socket = useMemo(
    () =>
      io(SERVER_URL || undefined, {
        transports: ['websocket', 'polling'],
        reconnectionDelay: 500,
        reconnectionDelayMax: 3000,
      }),
    [],
  );
  const [connected, setConnected] = useState(socket.connected);
  const [everConnected, setEverConnected] = useState(false);

  useEffect(() => {
    const onConnect = () => {
      setConnected(true);
      setEverConnected(true);
      void syncClock(socket);
    };
    const onDisconnect = () => setConnected(false);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    if (socket.connected) onConnect();
    // Re-sync occasionally: phones drift and sleep.
    const id = setInterval(() => socket.connected && void syncClock(socket, 3), 60_000);
    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      clearInterval(id);
    };
  }, [socket]);

  return <Ctx.Provider value={{ socket, connected, everConnected }}>{children}</Ctx.Provider>;
}

export function useSocket(): SocketCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useSocket outside SocketProvider');
  return ctx;
}
