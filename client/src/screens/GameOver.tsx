import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ClientState } from '@shared/types';
import { Avatar } from '../components/Avatar';
import { useBackdrop } from '../components/Backdrop';
import { Button } from '../components/Button';
import { Confetti } from '../components/Confetti';
import { CountdownText } from '../components/Countdown';
import { IconCrown } from '../components/icons';
import { useRoom } from '../hooks/useRoom';
import { cx } from '../lib/format';

export function GameOver({ state }: { state: ClientState }) {
  const { send, leave } = useRoom();
  const navigate = useNavigate();
  const [restarting, setRestarting] = useState(false);
  useBackdrop(null);
  const winners = (state.winners ?? []).map((id) => state.players.find((p) => p.id === id)).filter((p) => !!p);
  const isHost = state.you === state.hostId;
  const youWon = state.winners?.includes(state.you);
  const knockout = state.settings.mode === 'knockout';

  return (
    <div className="flex flex-1 flex-col gap-6 pb-6">
      <Confetti />
      <div className="flex flex-col items-center pt-6 text-center">
        <div className="relative flex items-center justify-center pt-4">
          {winners.slice(0, 3).map((w, i) => (
            <div key={w.id} className={cx('relative animate-pop-in', i > 0 && '-ml-5')} style={{ animationDelay: `${i * 120}ms` }}>
              <div className="absolute -inset-2 animate-spin-slow rounded-full opacity-90 blur-md" style={{ background: 'conic-gradient(#1ed760, #ffb800, #ff2e88, #8a5cff, #1ed760)' }} />
              <div className="relative rounded-full p-1" style={{ background: 'conic-gradient(#1ed760, #ffb800, #ff2e88, #8a5cff, #1ed760)' }}>
                <div className="rounded-full bg-bg p-1">
                  <Avatar id={w.id} name={w.name} size={winners.length > 1 ? 72 : 96} />
                </div>
              </div>
              <IconCrown
                width={34}
                height={34}
                className="absolute -top-6 left-1/2 -translate-x-1/2 -rotate-12 fill-amber-300/90 text-amber-200 drop-shadow-[0_4px_14px_rgba(255,184,0,0.7)]"
              />
            </div>
          ))}
          {winners.length === 0 && <IconCrown width={56} height={56} className="text-accent" />}
        </div>
        <p className="mt-6 text-xs font-bold uppercase tracking-[0.14em] text-muted">
          {winners.length > 1 ? 'Co-winners' : 'Winner'}
        </p>
        <h1
          className="text-gradient mt-1 text-balance bg-[length:200%_100%] text-[40px] font-black leading-[1.05] tracking-tight animate-hue"
          style={{ backgroundImage: 'linear-gradient(90deg, #ffffff, #5dffa0, #ffb800, #ff7ab8, #ffffff)' }}
        >
          {winners.length ? winners.map((w) => w.name).join(' & ') : 'No winner'}
        </h1>
        <p className="mt-2 text-muted">{youWon ? 'Your taste is undefeated. Take a bow.' : 'Best taste in the room, officially.'}</p>
      </div>

      <section>
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.1em] text-muted">Final standings</p>
        <ol className="flex flex-col gap-2">
          {(state.standings ?? []).map((s, i) => (
            <li
              key={s.playerId}
              className={cx(
                'flex animate-fade-up items-center gap-3 rounded-2xl border px-3 py-2.5',
                s.place === 1 ? 'border-accent/60 bg-accent/[0.12] backdrop-blur-xl' : 'border-white/[0.07] bg-surface/75 backdrop-blur-xl',
              )}
              style={{ animationDelay: `${300 + i * 60}ms` }}
            >
              <span className={cx('tabular w-6 text-center text-lg font-black', s.place === 1 ? 'text-accent' : 'text-muted')}>{s.place}</span>
              <Avatar id={s.playerId} name={s.name} size={34} dim={s.status === 'left'} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-bold">
                  {s.name}
                  {s.playerId === state.you && <span className="ml-1 text-xs font-medium text-muted">(you)</span>}
                </div>
                <div className="text-xs text-muted">
                  {s.status === 'left'
                    ? 'Left the game'
                    : knockout && s.eliminatedInRound
                      ? `Out in round ${s.eliminatedInRound}`
                      : s.place === 1
                        ? 'Champion'
                        : 'Finished'}
                </div>
              </div>
              <span className="tabular text-lg font-extrabold">{s.totalScore.toFixed(1)}</span>
            </li>
          ))}
        </ol>
      </section>

      <div className="mt-auto flex flex-col gap-2.5">
        {isHost ? (
          <Button
            onClick={async () => {
              setRestarting(true);
              if (!(await send('game:playAgain'))) setRestarting(false);
            }}
            disabled={restarting}
          >
            {restarting ? 'Setting up…' : state.isPublic && state.phaseEndsAt ? (
              <>
                Play again · <CountdownText endsAt={state.phaseEndsAt} />
              </>
            ) : (
              'Play again'
            )}
          </Button>
        ) : (
          <div className="flex min-h-14 items-center justify-center gap-1 rounded-full bg-white/[0.06] text-sm font-semibold text-muted">
            {state.isPublic && state.phaseEndsAt ? (
              <>
                Next game in <CountdownText endsAt={state.phaseEndsAt} className="font-black text-accent" />
              </>
            ) : (
              'Waiting for the host to start a rematch…'
            )}
          </div>
        )}
        <Button
          variant="ghost"
          onClick={() => {
            leave();
            navigate('/');
          }}
        >
          Leave
        </Button>
      </div>
    </div>
  );
}
