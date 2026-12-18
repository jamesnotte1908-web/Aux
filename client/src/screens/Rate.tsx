import { useEffect, useState } from 'react';
import type { ClientState } from '@shared/types';
import { useBackdrop } from '../components/Backdrop';
import { CountdownBar } from '../components/Countdown';
import { IconPlay } from '../components/icons';
import { RatingBar } from '../components/RatingBar';
import { YouTubeSlot } from '../components/YouTubePlayer';
import { useRoom } from '../hooks/useRoom';
import { useSyncedPlayback } from '../hooks/useSyncedPlayback';
import { cx } from '../lib/format';

export function Rate({ state }: { state: ClientState }) {
  const r = state.round!;
  const l = r.listen!;
  const { send } = useRoom();
  const key = `${r.number}-${l.index}`;
  const { needsTap, passthrough, tapToPlay } = useSyncedPlayback(l, key);
  const [local, setLocal] = useState<number | null>(l.yourRating);
  useBackdrop(l.song.videoId);

  useEffect(() => setLocal(l.yourRating), [key, l.yourRating]);

  const rate = (value: number) => {
    setLocal(value);
    void send('rating:set', { index: l.index, value });
  };

  const windowMs = state.timing.clip + state.timing.listenGrace + state.timing.listenLead;

  return (
    <div className="flex flex-1 flex-col gap-4 pb-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-bold">
          Song {l.index + 1} <span className="text-muted">of {l.total}</span>
        </p>
        <div className="flex gap-1.5" aria-hidden="true">
          {Array.from({ length: l.total }, (_, i) => (
            <span
              key={i}
              className={cx(
                'h-2 rounded-full transition-all duration-200',
                i === l.index ? 'w-6 bg-accent' : i < l.index ? 'w-2 bg-white/60' : 'w-2 bg-white/15',
              )}
            />
          ))}
        </div>
      </div>
      <p className="-mt-2 line-clamp-2 text-[15px] font-semibold text-white/80">{r.prompt.text}</p>

      <div key={key} className="animate-pop">
        <YouTubeSlot
          overlay={
            needsTap ? (
              passthrough ? (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center p-3" style={{ pointerEvents: 'none' }}>
                  <span className="rounded-full bg-black/80 px-4 py-2 text-sm font-semibold">Tap the video to start it</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={tapToPlay}
                  className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/60 backdrop-blur-sm"
                >
                  <span className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-black shadow-xl">
                    <IconPlay width={28} height={28} className="ml-1" />
                  </span>
                  <span className="text-lg font-bold">Tap to play</span>
                </button>
              )
            ) : null
          }
        />
      </div>
      <div>
        <CountdownBar endsAt={l.endsAt} totalMs={windowMs} />
        <div className="tabular mt-2 flex justify-between text-xs font-medium text-muted">
          <span>{l.isYours ? 'Your pick is playing' : l.canRate ? 'Rate before the clip ends' : 'Listening'}</span>
          <span aria-live="off">
            {l.ratedCount} of {l.raterCount} rated
          </span>
        </div>
      </div>

      <div className="min-w-0">
        <h2 className="line-clamp-2 text-xl font-extrabold leading-tight tracking-tight">{l.song.title}</h2>
        <p className="mt-0.5 truncate text-muted">{l.song.channel}</p>
      </div>

      <div className="mt-auto">
        {l.isYours ? (
          <div className="flex min-h-[88px] flex-col items-center justify-center rounded-2xl border border-accent/40 bg-accent/[0.08] text-center">
            <span className="text-lg font-extrabold text-accent">Your song</span>
            <span className="text-sm text-muted">Keep a straight face. Nobody knows it's yours.</span>
          </div>
        ) : l.canRate ? (
          <RatingBar value={local} onRate={rate} />
        ) : (
          <div className="flex min-h-[88px] items-center justify-center rounded-2xl border border-line bg-surface/80 text-sm text-muted">
            Listen along
          </div>
        )}
      </div>
    </div>
  );
}
