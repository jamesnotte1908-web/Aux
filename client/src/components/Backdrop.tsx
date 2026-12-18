import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

const Ctx = createContext<(id: string | null) => void>(() => {});

/** Screens call this to set the blurred background to a song's thumbnail. */
export function useBackdrop(videoId: string | null | undefined): void {
  const set = useContext(Ctx);
  useEffect(() => {
    set(videoId ?? null);
  }, [videoId, set]);
}

interface Layer {
  id: string | null;
  key: number;
}

export function BackdropProvider({ children }: { children: ReactNode }) {
  const [layers, setLayers] = useState<Layer[]>([{ id: null, key: 0 }]);
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    setLayers((prev) => {
      if (prev[prev.length - 1]?.id === current) return prev;
      return [...prev.slice(-1), { id: current, key: Date.now() }];
    });
    const t = setTimeout(() => setLayers((prev) => prev.slice(-1)), 900);
    return () => clearTimeout(t);
  }, [current]);

  return (
    <Ctx.Provider value={setCurrent}>
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-bg" aria-hidden="true">
        {layers.map((l) =>
          l.id ? (
            <div key={l.key} className="absolute inset-0 animate-fade-in">
              <img
                src={`https://i.ytimg.com/vi/${l.id}/hqdefault.jpg`}
                alt=""
                className="absolute inset-[-10%] h-[120%] w-[120%] scale-110 object-cover opacity-25 blur-3xl saturate-150"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-bg/30 via-bg/50 to-bg" />
            </div>
          ) : (
            <div
              key={l.key}
              className="absolute inset-0 animate-fade-in"
              style={{
                background:
                  'radial-gradient(120% 60% at 50% -10%, rgba(30,215,96,0.16), transparent 60%), radial-gradient(80% 50% at 100% 100%, rgba(30,215,96,0.06), transparent 70%)',
              }}
            />
          ),
        )}
      </div>
      {children}
    </Ctx.Provider>
  );
}
