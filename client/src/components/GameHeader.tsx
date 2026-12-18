import type { ClientState } from '@shared/types';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRoom } from '../hooks/useRoom';
import { Equalizer } from './Logo';
import { vibeGradient } from '../lib/vibes';
import { Pill } from './Layout';

export function GameHeader({ state }: { state: ClientState }) {
  const r = state.round;
  const { leave } = useRoom();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const activeCount = state.players.filter((p) => p.status === 'active').length;
  return (
    <header className="flex items-center justify-between gap-2 py-3">
      <div className="flex min-w-0 items-center gap-2 rounded-full border border-white/[0.08] bg-black/30 py-1.5 pl-3 pr-3.5 backdrop-blur-md">
        <Equalizer
          height={16}
          barWidth={3}
          gap={2}
          playing={state.phase === 'listen' || state.phase === 'prompt'}
          color={vibeGradient(r?.prompt.vibe ?? null, 180)}
        />
        {state.phase === 'gameover' && <span className="text-sm font-bold">Game over</span>}
        {r && state.phase !== 'gameover' && (
          <span className="truncate text-sm font-bold">
            Round {r.number}
            {r.totalRounds ? <span className="text-muted"> of {r.totalRounds}</span> : null}
          </span>
        )}
        {r?.isSuddenDeath && state.phase !== 'gameover' && <Pill tone="danger">Sudden death</Pill>}
        {!r?.isSuddenDeath && state.settings.mode === 'knockout' && state.phase !== 'gameover' && (
          <span className="hidden text-sm text-muted min-[360px]:inline">· {activeCount} left</span>
        )}
      </div>
      {confirming ? (
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="min-h-10 rounded-full bg-danger px-3 text-sm font-bold"
            onClick={() => {
              leave();
              navigate('/');
            }}
          >
            Leave game
          </button>
          <button type="button" className="min-h-10 rounded-full px-3 text-sm text-muted" onClick={() => setConfirming(false)}>
            Stay
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="min-h-10 rounded-full px-3 text-sm font-semibold text-muted hover:bg-white/[0.06] hover:text-white"
        >
          Leave
        </button>
      )}
    </header>
  );
}
