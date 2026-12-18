import { useEffect, useState } from 'react';
import type { Socket } from 'socket.io-client';

/** Estimated (server time - local time) in ms. */
let offset = 0;

export function serverNow(): number {
  return Date.now() + offset;
}

/** Ping/pong a few times and keep the lowest-latency sample (NTP-style). */
export async function syncClock(socket: Socket, samples = 5): Promise<number> {
  let best: { rtt: number; offset: number } | null = null;
  for (let i = 0; i < samples; i++) {
    const t0 = Date.now();
    const res = await new Promise<{ serverNow: number } | null>((resolve) => {
      const timer = setTimeout(() => resolve(null), 3000);
      socket.emit('time:sync', { clientTime: t0 }, (r: { serverNow: number }) => {
        clearTimeout(timer);
        resolve(r);
      });
    });
    const t1 = Date.now();
    if (!res) continue;
    const rtt = t1 - t0;
    const o = res.serverNow - (t0 + rtt / 2);
    if (!best || rtt < best.rtt) best = { rtt, offset: o };
  }
  if (best) offset = best.offset;
  return offset;
}

/** Re-render on an interval with the current server time. */
export function useServerNow(intervalMs = 250, enabled = true): number {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => setNow(serverNow()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs, enabled]);
  return now;
}
