/**
 * Free hosting (Render's free plan) puts the server to sleep after ~15 minutes without visitors,
 * so the next player waits up to a minute for it to wake. Visiting our own public address every
 * few minutes counts as traffic and keeps it awake. Render sets RENDER_EXTERNAL_URL itself;
 * KEEP_AWAKE_URL overrides it elsewhere, and KEEP_AWAKE=false turns this off.
 */
/** What the health endpoint reports, so we can see from outside that pings are going through. */
export const keepAwakeStatus: { url: string | null; lastOkAt: string | null; lastError: string | null; ok: number; failed: number } = {
  url: null,
  lastOkAt: null,
  lastError: null,
  ok: 0,
  failed: 0,
};

export function startKeepAwake(env: NodeJS.ProcessEnv = process.env, intervalMs = 10 * 60 * 1000): (() => void) | null {
  const base = env.KEEP_AWAKE_URL || env.RENDER_EXTERNAL_URL;
  if (!base || env.KEEP_AWAKE === 'false') return null;
  const url = new URL('/api/health', base).toString();
  keepAwakeStatus.url = url;

  const ping = async (retry: boolean) => {
    try {
      const res = await fetch(url, { headers: { 'user-agent': 'aux-arena-keep-awake' }, signal: AbortSignal.timeout(20_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      keepAwakeStatus.ok += 1;
      keepAwakeStatus.lastOkAt = new Date().toISOString();
    } catch (e) {
      keepAwakeStatus.failed += 1;
      keepAwakeStatus.lastError = (e as Error).message;
      if (retry) setTimeout(() => void ping(false), 30_000).unref();
      else console.warn(`[keep-awake] ping failed: ${(e as Error).message}`);
    }
  };

  const timer = setInterval(() => void ping(true), intervalMs);
  timer.unref();
  setTimeout(() => void ping(true), Math.min(intervalMs, 60_000)).unref();
  console.log(`[keep-awake] pinging ${url} every ${Math.round(intervalMs / 60_000)} min`);
  return () => clearInterval(timer);
}
