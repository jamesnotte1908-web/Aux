/**
 * Free hosting (Render's free plan) puts the server to sleep after ~15 minutes without visitors,
 * so the next player waits up to a minute for it to wake. Visiting our own public address every
 * few minutes counts as traffic and keeps it awake. Render sets RENDER_EXTERNAL_URL itself;
 * KEEP_AWAKE_URL overrides it elsewhere, and KEEP_AWAKE=false turns this off.
 */
export function startKeepAwake(env: NodeJS.ProcessEnv = process.env, intervalMs = 10 * 60 * 1000): (() => void) | null {
  const base = env.KEEP_AWAKE_URL || env.RENDER_EXTERNAL_URL;
  if (!base || env.KEEP_AWAKE === 'false') return null;
  const url = new URL('/api/health', base).toString();

  const ping = async (retry: boolean) => {
    try {
      const res = await fetch(url, { headers: { 'user-agent': 'aux-arena-keep-awake' }, signal: AbortSignal.timeout(20_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    } catch (e) {
      if (retry) setTimeout(() => void ping(false), 30_000).unref();
      else console.warn(`[keep-awake] ping failed: ${(e as Error).message}`);
    }
  };

  const timer = setInterval(() => void ping(true), intervalMs);
  timer.unref();
  console.log(`[keep-awake] pinging ${url} every ${Math.round(intervalMs / 60_000)} min`);
  return () => clearInterval(timer);
}
