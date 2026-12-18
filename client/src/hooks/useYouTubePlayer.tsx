import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

/** A short, embeddable video used only to unlock audio on mobile (muted, paused immediately). */
const UNLOCK_VIDEO_ID = 'dQw4w9WgXcQ';
export const EMBED_ERROR_CODES = [2, 5, 100, 101, 150, 153];

export const PlayerState = {
  UNSTARTED: -1,
  ENDED: 0,
  PLAYING: 1,
  PAUSED: 2,
  BUFFERING: 3,
  CUED: 5,
} as const;

export interface LoadOptions {
  videoId: string;
  startSeconds: number;
  endSeconds?: number;
  autoplay: boolean;
}

interface PlayerCtx {
  ready: boolean;
  apiFailed: boolean;
  unlocked: boolean;
  unlocking: boolean;
  unlock: () => void;
  state: number;
  videoId: string | null;
  error: { videoId: string; code: number } | null;
  load: (o: LoadOptions) => void;
  play: () => void;
  pause: () => void;
  stop: () => void;
  seek: (seconds: number) => void;
  currentTime: () => number;
  duration: () => number;
  registerSlot: (el: HTMLElement | null) => void;
  overlayEl: HTMLElement | null;
}

const Ctx = createContext<PlayerCtx | null>(null);

let apiPromise: Promise<typeof YT> | null = null;

/** Captured at load so in-app navigation keeps it. */
const DEBUG_HOOK = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug');

function loadApi(): Promise<typeof YT> {
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    const w = window as unknown as { YT?: typeof YT; onYouTubeIframeAPIReady?: () => void };
    if (w.YT?.Player) return resolve(w.YT);
    const prev = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = () => {
      prev?.();
      if (w.YT) resolve(w.YT);
    };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.async = true;
    tag.onerror = () => reject(new Error('YouTube player failed to load'));
    document.head.appendChild(tag);
    setTimeout(() => reject(new Error('YouTube player load timeout')), 20_000);
  });
  return apiPromise;
}

export function YouTubeProvider({ children }: { children: ReactNode }) {
  const layerRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const [overlayEl, setOverlayEl] = useState<HTMLDivElement | null>(null);
  const playerRef = useRef<YT.Player | null>(null);
  const slotRef = useRef<HTMLElement | null>(null);
  const [ready, setReady] = useState(false);
  const [apiFailed, setApiFailed] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const unlockingRef = useRef(false);
  const [state, setState] = useState<number>(PlayerState.UNSTARTED);
  const [videoId, setVideoId] = useState<string | null>(null);
  const videoIdRef = useRef<string | null>(null);
  const [error, setError] = useState<PlayerCtx['error']>(null);

  // Create the single persistent player.
  useEffect(() => {
    let cancelled = false;
    loadApi()
      .then((yt) => {
        if (cancelled || !mountRef.current || playerRef.current) return;
        playerRef.current = new yt.Player(mountRef.current, {
          width: '100%',
          height: '100%',
          playerVars: {
            playsinline: 1,
            controls: 0,
            disablekb: 1,
            rel: 0,
            fs: 0,
            iv_load_policy: 3,
            origin: window.location.origin,
          },
          events: {
            onReady: (e) => {
              if (cancelled) return;
              // Opt-in test hook (?debug=1) so automated checks can inspect the real player.
              if (DEBUG_HOOK) {
                (window as unknown as { __auxPlayer?: YT.Player }).__auxPlayer = e.target;
              }
              setReady(true);
            },
            onStateChange: (e) => {
              setState(e.data);
              if (unlockingRef.current && e.data === PlayerState.PLAYING) {
                unlockingRef.current = false;
                e.target.pauseVideo();
                e.target.unMute();
                e.target.setVolume(100);
                setUnlocking(false);
                setUnlocked(true);
              }
            },
            onError: (e) => {
              if (unlockingRef.current) {
                unlockingRef.current = false;
                setUnlocking(false);
                setUnlocked(true);
                return;
              }
              const id = videoIdRef.current;
              if (id) setError({ videoId: id, code: Number(e.data) });
            },
          },
        });
      })
      .catch(() => !cancelled && setApiFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  // Keep the fixed player layer glued to the active slot (or parked off-screen).
  useLayoutEffect(() => {
    let raf = 0;
    let last = '';
    const tick = () => {
      const layer = layerRef.current;
      const slot = slotRef.current;
      if (layer) {
        let style: string;
        if (slot && slot.isConnected) {
          const r = slot.getBoundingClientRect();
          style = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;opacity:1;pointer-events:auto;`;
        } else {
          style = 'left:-10000px;top:0;width:320px;height:180px;opacity:0;pointer-events:none;';
        }
        if (style !== last) {
          layer.style.cssText = style;
          last = style;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const p = () => playerRef.current;

  const unlock = useCallback(() => {
    const player = p();
    if (!player || unlockingRef.current) return;
    unlockingRef.current = true;
    setUnlocking(true);
    // Must run synchronously inside the tap handler so iOS counts it as a user gesture.
    player.mute();
    player.loadVideoById({ videoId: UNLOCK_VIDEO_ID, startSeconds: 1 });
    player.playVideo();
    setTimeout(() => {
      if (unlockingRef.current) {
        unlockingRef.current = false;
        player.pauseVideo();
        player.unMute();
        setUnlocking(false);
        setUnlocked(true);
      }
    }, 4000);
  }, []);

  useEffect(() => {
    if (DEBUG_HOOK) (window as unknown as { __auxUnlocked?: boolean }).__auxUnlocked = unlocked;
  }, [unlocked]);

  // Browsers only allow sound after a tap on the page. Instead of asking for a dedicated tap,
  // use the first ordinary one (Join, Create lobby, a name field...) while the player is idle.
  useEffect(() => {
    if (unlocked) return;
    const onGesture = () => {
      if (!ready || unlockingRef.current) return;
      if (slotRef.current?.isConnected) return; // player is on screen (e.g. clip preview): don't hijack it
      unlock();
    };
    const events = ['pointerup', 'touchend', 'click', 'keydown'] as const;
    for (const ev of events) document.addEventListener(ev, onGesture, { capture: true, passive: true });
    return () => {
      for (const ev of events) document.removeEventListener(ev, onGesture, { capture: true });
    };
  }, [ready, unlocked, unlock]);

  const load = useCallback((o: LoadOptions) => {
    const player = p();
    if (!player) return;
    videoIdRef.current = o.videoId;
    setVideoId(o.videoId);
    setError(null);
    const args = { videoId: o.videoId, startSeconds: o.startSeconds, endSeconds: o.endSeconds };
    if (o.autoplay) {
      player.unMute();
      player.loadVideoById(args);
    } else player.cueVideoById(args);
  }, []);

  const play = useCallback(() => {
    p()?.unMute();
    p()?.playVideo();
  }, []);
  const pause = useCallback(() => p()?.pauseVideo(), []);
  const seek = useCallback((s: number) => p()?.seekTo(Math.max(0, s), true), []);
  const currentTime = useCallback(() => p()?.getCurrentTime?.() ?? 0, []);
  const duration = useCallback(() => p()?.getDuration?.() ?? 0, []);
  const registerSlot = useCallback((el: HTMLElement | null) => {
    slotRef.current = el;
  }, []);

  const value = useMemo<PlayerCtx>(
    () => ({
      ready,
      apiFailed,
      unlocked,
      unlocking,
      unlock,
      state,
      videoId,
      error,
      load,
      play,
      pause,
      stop: pause,
      seek,
      currentTime,
      duration,
      registerSlot,
      overlayEl,
    }),
    [ready, apiFailed, unlocked, unlocking, unlock, state, videoId, error, load, play, pause, seek, currentTime, duration, registerSlot, overlayEl],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <div
        ref={layerRef}
        className="fixed z-[60] overflow-hidden rounded-2xl bg-black"
        style={{ left: -10000, top: 0, width: 320, height: 180, opacity: 0 }}
        aria-hidden={false}
      >
        <div ref={mountRef} className="h-full w-full" />
        <div ref={setOverlayEl} className="pointer-events-none absolute inset-0 [&>*]:pointer-events-auto" />
      </div>
    </Ctx.Provider>
  );
}

export function useYouTubePlayer(): PlayerCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useYouTubePlayer outside YouTubeProvider');
  return ctx;
}
