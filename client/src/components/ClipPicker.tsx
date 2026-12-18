import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { SearchResult, Song } from '@shared/types';
import { EMBED_ERROR_CODES, PlayerState, useYouTubePlayer } from '../hooks/useYouTubePlayer';
import { cx, formatTime } from '../lib/format';
import { Button } from './Button';
import { IconPause, IconPlay } from './icons';
import { Sheet } from './Sheet';
import { YouTubeSlot } from './YouTubePlayer';

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

export function ClipPicker({
  result,
  clipLength,
  onCancel,
  onConfirm,
}: {
  result: SearchResult;
  clipLength: number;
  onCancel: () => void;
  onConfirm: (song: Song) => void;
}) {
  const player = useYouTubePlayer();
  const { load, play, pause, seek, currentTime, duration: readDuration } = player;
  const [duration, setDuration] = useState(0);
  const [start, setStart] = useState(0);
  const [now, setNow] = useState(0);
  const [dragging, setDragging] = useState(false);
  const touched = useRef(false);
  const durationRef = useRef(0);
  const startRef = useRef(0);
  startRef.current = start;
  const trackRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ x: number; start: number; lastSeek: number } | null>(null);

  const maxStart = Math.max(0, Math.floor(duration - clipLength));
  const tooShort = duration > 0 && duration < clipLength;
  const embedError = player.error && player.error.videoId === result.videoId && EMBED_ERROR_CODES.includes(player.error.code);
  const playing = player.state === PlayerState.PLAYING && player.videoId === result.videoId;

  // Load + autoplay (the tap on "Select" is the user gesture).
  useEffect(() => {
    const guess = result.durationSec ? Math.round(result.durationSec * 0.3) : 0;
    setStart(guess);
    setDuration(0);
    durationRef.current = 0;
    touched.current = false;
    load({ videoId: result.videoId, startSeconds: guess, autoplay: true });
  }, [result.videoId, result.durationSec, load]);

  // Poll the real duration and playhead; stop at the end of the window.
  useEffect(() => {
    const id = setInterval(() => {
      const d = readDuration();
      if (d > 0 && durationRef.current === 0) {
        durationRef.current = d;
        setDuration(d);
        if (!touched.current) {
          const def = clamp(Math.round(d * 0.3), 0, Math.max(0, Math.floor(d - clipLength)));
          setStart(def);
          startRef.current = def;
          if (Math.abs(currentTime() - def) > 2) seek(def);
        }
      }
      const t = currentTime();
      setNow(t);
      if (!dragRef.current && t >= startRef.current + clipLength - 0.15 && t > 0) pause();
    }, 150);
    return () => clearInterval(id);
  }, [readDuration, currentTime, seek, pause, clipLength]);

  const playWindow = useCallback(
    (from: number) => {
      seek(from);
      play();
    },
    [seek, play],
  );

  const moveTo = (s: number, seekNow: boolean) => {
    const next = clamp(Math.round(s), 0, maxStart);
    touched.current = true;
    setStart(next);
    if (seekNow) playWindow(next);
    return next;
  };

  const pxToSec = (dx: number) => {
    const w = trackRef.current?.getBoundingClientRect().width ?? 1;
    return (dx / w) * (duration || 1);
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!duration) return;
    const rect = trackRef.current!.getBoundingClientRect();
    const winLeft = rect.left + (start / duration) * rect.width;
    const winRight = winLeft + (clipLength / duration) * rect.width;
    let base = start;
    if (e.clientX < winLeft || e.clientX > winRight) {
      // Tap outside the window: centre it on the tap.
      base = moveTo(((e.clientX - rect.left) / rect.width) * duration - clipLength / 2, false);
    }
    dragRef.current = { x: e.clientX, start: base, lastSeek: 0 };
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const next = moveTo(d.start + pxToSec(e.clientX - d.x), false);
    const t = performance.now();
    if (t - d.lastSeek > 220) {
      d.lastSeek = t;
      playWindow(next);
    }
  };

  const onPointerUp = () => {
    if (!dragRef.current) return;
    dragRef.current = null;
    setDragging(false);
    playWindow(startRef.current);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, PageDown: -5, PageUp: 5 }[e.key];
    if (step !== undefined) {
      e.preventDefault();
      moveTo(start + step, true);
    } else if (e.key === 'Home') moveTo(0, true);
    else if (e.key === 'End') moveTo(maxStart, true);
  };

  const leftPct = duration ? (start / duration) * 100 : 0;
  const widthPct = duration ? Math.min(100, (clipLength / duration) * 100) : 0;
  const headPct = duration ? clamp((now / duration) * 100, 0, 100) : 0;

  return (
    <Sheet title="Clip your moment" onClose={onCancel}>
      <YouTubeSlot
        overlay={
          embedError ? (
            <div className="absolute inset-0 flex items-center justify-center bg-black/85 p-6 text-center font-semibold">
              This video can't be played here, pick another
            </div>
          ) : null
        }
      />
      <div className="mt-3 flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="line-clamp-2 font-bold leading-snug">{result.title}</div>
          <div className="truncate text-sm text-muted">{result.channel}</div>
        </div>
        <button
          type="button"
          onClick={() => (playing ? pause() : playWindow(start))}
          disabled={!!embedError || !player.ready}
          aria-label={playing ? 'Pause' : 'Play clip'}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-black transition-transform active:scale-90 disabled:opacity-35"
        >
          {playing ? <IconPause /> : <IconPlay className="ml-0.5" />}
        </button>
      </div>

      <div className="mt-4">
        <div className="mb-2 flex items-baseline justify-between">
          <span className="tabular text-2xl font-extrabold tracking-tight">
            {formatTime(start)} <span className="text-muted">–</span> {formatTime(start + clipLength)}
          </span>
          <span className="tabular text-sm text-muted">{duration ? formatTime(duration) : 'Reading length…'}</span>
        </div>
        <div
          ref={trackRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className={cx('relative h-14 touch-none select-none rounded-2xl bg-white/[0.06]', duration ? 'cursor-pointer' : 'opacity-50')}
        >
          {/* decorative waveform */}
          <div className="pointer-events-none absolute inset-x-2 inset-y-3 flex items-center gap-[3px] opacity-40" aria-hidden="true">
            {Array.from({ length: 48 }, (_, i) => (
              <span
                key={i}
                className="flex-1 rounded-full bg-white"
                style={{ height: `${25 + Math.abs(Math.sin(i * 1.7) * 55 + Math.cos(i * 0.6) * 20)}%` }}
              />
            ))}
          </div>
          {duration > 0 && (
            <div
              role="slider"
              tabIndex={0}
              aria-label="Clip start"
              aria-valuemin={0}
              aria-valuemax={maxStart}
              aria-valuenow={start}
              aria-valuetext={`${formatTime(start)} to ${formatTime(start + clipLength)}`}
              onKeyDown={onKeyDown}
              className={cx(
                'absolute inset-y-0 rounded-2xl border-[3px] border-accent bg-accent/25 transition-shadow',
                dragging ? 'shadow-[0_0_0_6px_rgba(30,215,96,0.25)] cursor-grabbing' : 'cursor-grab',
              )}
              style={{ left: `${leftPct}%`, width: `${widthPct}%`, minWidth: 28 }}
            >
              <span className="absolute inset-y-3 left-1 w-1 rounded-full bg-accent" />
              <span className="absolute inset-y-3 right-1 w-1 rounded-full bg-accent" />
            </div>
          )}
          {duration > 0 && (
            <div className="pointer-events-none absolute inset-y-1 w-0.5 rounded-full bg-white" style={{ left: `${headPct}%` }} aria-hidden="true" />
          )}
        </div>
        <p className="mt-2 text-center text-xs text-muted">Drag the green window to your {clipLength}s moment</p>
      </div>

      {tooShort && <p className="mt-3 text-center text-sm text-danger">This video is shorter than {clipLength}s, pick another</p>}

      <div className="mt-4 flex gap-2.5">
        <Button variant="outline" full={false} className="shrink-0" onClick={() => playWindow(start)} disabled={!!embedError || !duration}>
          <IconPlay width={16} height={16} /> Preview
        </Button>
        <Button
          full={false}
          className="flex-1"
          onClick={() =>
            onConfirm({
              videoId: result.videoId,
              title: result.title,
              channel: result.channel,
              thumbnail: result.thumbnail,
              startSec: start,
              endSec: start + clipLength,
            })
          }
          disabled={!!embedError || !duration || tooShort}
        >
          Confirm selection
        </Button>
      </div>
      <button type="button" onClick={onCancel} className="mx-auto mt-1 flex min-h-11 items-center px-4 text-sm font-semibold text-muted hover:text-white">
        Cancel
      </button>
    </Sheet>
  );
}
