import { useEffect, useState } from 'react';
import type { ClientState } from '@shared/types';
import { useBackdrop } from '../components/Backdrop';
import { CountdownBar } from '../components/Countdown';
import { IconPlay } from '../components/icons';
import { RatingBar } from '../components/RatingBar';
import { Reactions } from '../components/Reactions';
import { YouTubeSlot } from '../components/YouTubePlayer';
import { useRoom } from '../hooks/useRoom';
import { useSyncedPlayback } from '../hooks/useSyncedPlayback';
import { cx } from '../lib/format';
import { Equalizer } from '../components/Logo';
import { vibeGradient } from '../lib/vibes';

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
                i === l.index ? 'w-6' : i < l.index ? 'w-2 bg-white/60' : 'w-2 bg-white/15',
              )}
              style={i === l.index ? { background: vibeGradient(r.prompt.vibe, 90) } : undefined}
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
        <CountdownBar endsAt={l.endsAt} totalMs={windowMs} color={vibeGradient(r.prompt.vibe, 90)} />
        <p className="mt-2 text-xs font-medium text-muted">
          {l.isYours ? 'Your pick is playing' : l.canRate ? 'Rate before the clip ends' : 'Listening'}
        </p>
      </div>

      <div className="flex min-w-0 items-start gap-3">
        <Equalizer height={22} barWidth={4} gap={3} playing={!needsTap} color={vibeGradient(r.prompt.vibe, 180)} className="mt-1 shrink-0" />
        <div className="min-w-0">
          <h2 className="line-clamp-2 text-[22px] font-black leading-tight tracking-tight">{l.song.title}</h2>
          <p className="mt-0.5 truncate text-muted">{l.song.channel}</p>
        </div>
      </div>

      {/* Votes coming in: one pip per listener, filled as they rate. */}
      <div className="flex flex-1 flex-col items-center justify-center gap-2.5 py-4" aria-live="off">
        <div className="mb-3 w-full">
          <Reactions resetKey={key} />
        </div>
        <div className="flex flex-wrap justify-center gap-1.5" aria-hidden="true">
          {Array.from({ length: l.raterCount }, (_, i) => (
            <span
              key={i}
              className={cx('h-2.5 w-2.5 rounded-full transition-all duration-300', i < l.ratedCount ? 'scale-110' : 'bg-white/15')}
              style={i < l.ratedCount ? { background: vibeGradient(r.prompt.vibe) } : undefined}
            />
          ))}
        </div>
        <span className="tabular text-xs font-semibold text-white/50">
          {l.ratedCount === l.raterCount && l.raterCount > 0 ? 'Everyone has voted' : `${l.ratedCount} of ${l.raterCount} voted`}
        </span>
      </div>

      <div>
        {l.isYours ? (
          <div className="relative flex min-h-[88px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-surface/75 text-center backdrop-blur-xl">
            <span className="absolute inset-0 opacity-20" style={{ background: vibeGradient(r.prompt.vibe) }} aria-hidden="true" />
            <span className="text-gradient relative text-lg font-black" style={{ backgroundImage: vibeGradient(r.prompt.vibe, 90) }}>
              Your song
            </span>
            <span className="relative text-sm text-white/70">Keep a straight face. Nobody knows it's yours.</span>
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
