import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Vibe } from '@shared/constants';
import { ArtWall } from './ArtWall';
import { ACCENT_COLORS, VIBE_COLORS, artForVibe } from '../lib/vibes';

/**
 * Screen backgrounds:
 *  - "song:<id>"  the current song's art, big and blurred
 *  - "vibe:<v>"   a drifting wall of album art tinted in the vibe's colors
 *  - "wall"       the default: a dim wall of album art
 *  - "none"       glow only (screens that draw their own hero)
 */
type Key = `song:${string}` | `vibe:${Vibe}` | 'wall' | 'none';

const Ctx = createContext<(key: Key) => void>(() => {});

function useBackdropKey(key: Key): void {
  const set = useContext(Ctx);
  useEffect(() => {
    set(key);
  }, [key, set]);
}

/** Blurred art of a song; falls back to the vibe's wall, or the general album-art wall. */
export function useBackdrop(videoId: string | null | undefined, fallbackVibe?: Vibe | null): void {
  useBackdropKey(videoId ? `song:${videoId}` : fallbackVibe ? `vibe:${fallbackVibe}` : 'wall');
}

export function useVibeBackdrop(vibe: Vibe | null | undefined): void {
  useBackdropKey(vibe ? `vibe:${vibe}` : 'wall');
}

export function usePlainBackdrop(): void {
  useBackdropKey('none');
}

interface Layer {
  key: Key;
  n: number;
}

function glow(from: string, to: string, strength = 1): string {
  const a = (hex: string, alpha: number) => `${hex}${Math.round(alpha * strength * 255).toString(16).padStart(2, '0')}`;
  return `radial-gradient(90% 55% at 15% -5%, ${a(from, 0.32)}, transparent 65%), radial-gradient(80% 50% at 105% 105%, ${a(to, 0.22)}, transparent 70%)`;
}

const ALL_ART = artForVibe(null);

function LayerView({ k }: { k: Key }) {
  if (k.startsWith('song:')) {
    const id = k.slice(5);
    return (
      <>
        <img
          src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}
          alt=""
          className="absolute inset-[-10%] h-[120%] w-[120%] scale-110 object-cover opacity-40 blur-3xl saturate-[1.8]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-bg/20 via-bg/55 to-bg" />
      </>
    );
  }
  if (k.startsWith('vibe:')) {
    const vibe = k.slice(5) as Vibe;
    const c = VIBE_COLORS[vibe];
    return (
      <>
        <ArtWall ids={artForVibe(vibe)} className="opacity-[0.28]" speed={70} />
        <div className="absolute inset-0" style={{ background: `linear-gradient(160deg, ${c.from}40, transparent 45%, ${c.to}30)` }} />
        <div className="absolute inset-0 bg-gradient-to-b from-bg/60 via-bg/80 to-bg" />
        <div className="absolute inset-0" style={{ background: glow(c.from, c.to, 1.2) }} />
      </>
    );
  }
  if (k === 'wall') {
    return (
      <>
        <ArtWall ids={ALL_ART} className="opacity-[0.16]" speed={90} />
        <div className="absolute inset-0 bg-gradient-to-b from-bg/40 via-bg/75 to-bg" />
        <div className="absolute inset-0" style={{ background: glow(ACCENT_COLORS.from, '#8a5cff', 0.8) }} />
      </>
    );
  }
  return <div className="absolute inset-0" style={{ background: glow(ACCENT_COLORS.from, '#8a5cff', 0.8) }} />;
}

export function BackdropProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<Key>('wall');
  const [layers, setLayers] = useState<Layer[]>([{ key: 'wall', n: 0 }]);

  useEffect(() => {
    setLayers((prev) => {
      if (prev[prev.length - 1]?.key === current) return prev;
      return [...prev.slice(-1), { key: current, n: Date.now() }];
    });
    const t = setTimeout(() => setLayers((prev) => prev.slice(-1)), 900);
    return () => clearTimeout(t);
  }, [current]);

  return (
    <Ctx.Provider value={setCurrent}>
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-bg [contain:strict] [transform:translateZ(0)]" aria-hidden="true">
        {layers.map((l) => (
          <div key={l.n} className="absolute inset-0 animate-fade-in">
            <LayerView k={l.key} />
          </div>
        ))}
        <div className="grain absolute inset-0" />
      </div>
      {children}
    </Ctx.Provider>
  );
}
