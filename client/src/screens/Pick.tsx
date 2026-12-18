import { useEffect, useMemo, useRef, useState } from 'react';
import type { ClientState, SearchResult, Song } from '@shared/types';
import { useBackdrop } from '../components/Backdrop';
import { Button } from '../components/Button';
import { ClipPicker } from '../components/ClipPicker';
import { CountdownBar, CountdownText } from '../components/Countdown';
import { IconCheck, IconSearch, IconX } from '../components/icons';
import { SongCard, SongCardSkeleton } from '../components/SongCard';
import { useRoom } from '../hooks/useRoom';
import { apiUrl } from '../lib/config';
import { VIBE_LABELS } from '@shared/constants';
import { SONGS } from '@shared/songs';
import { VIBE_COLORS, artUrl, vibeGradient } from '../lib/vibes';

type SearchState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'done'; results: SearchResult[] }
  | { kind: 'error'; message: string };

function useSearch(query: string): SearchState {
  const [state, setState] = useState<SearchState>({ kind: 'idle' });
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setState({ kind: 'idle' });
      return;
    }
    const ctrl = new AbortController();
    setState({ kind: 'loading' });
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(apiUrl(`/api/search?q=${encodeURIComponent(q)}`), { signal: ctrl.signal });
        const body = (await res.json().catch(() => ({}))) as { results?: SearchResult[]; error?: string };
        if (!res.ok) setState({ kind: 'error', message: body.error ?? 'Search is having a moment, try again' });
        else setState({ kind: 'done', results: body.results ?? [] });
      } catch (err) {
        if ((err as Error).name !== 'AbortError') setState({ kind: 'error', message: 'Search is having a moment, try again' });
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [query]);
  return state;
}

export function Pick({ state }: { state: ClientState }) {
  const r = state.round!;
  const { send } = useRoom();
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<SearchResult | null>(null);
  const [changing, setChanging] = useState(false);
  const search = useSearch(query);
  const inputRef = useRef<HTMLInputElement>(null);
  const mine = r.yourSubmission;
  useBackdrop(selected?.videoId ?? mine?.videoId ?? null, r.prompt.vibe);
  const ideas = useMemo(
    () => SONGS.filter((x) => x.vibes.includes(r.prompt.vibe)).sort(() => Math.random() - 0.5).slice(0, 8),
    [r.prompt.vibe, r.number],
  );

  const participantsCount = r.participants.length;
  const showSearch = r.youAreParticipant && (!mine || changing);

  const confirm = async (song: Song) => {
    const ok = await send('song:submit', song);
    if (ok) {
      setSelected(null);
      setChanging(false);
      setQuery('');
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-4 pb-4">
      <div className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-surface/75 px-4 py-3.5 backdrop-blur-xl">
        <span className="absolute inset-y-0 left-0 w-1" style={{ background: vibeGradient(r.prompt.vibe, 180) }} aria-hidden="true" />
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="text-[11px] font-black uppercase tracking-[0.1em]" style={{ color: VIBE_COLORS[r.prompt.vibe].from }}>
              {VIBE_LABELS[r.prompt.vibe].label}
            </span>
            <p className="mt-0.5 text-[17px] font-bold leading-snug">{r.prompt.text}</p>
          </div>
          <CountdownText endsAt={state.phaseEndsAt} className="shrink-0 text-2xl font-extrabold" />
        </div>
        <CountdownBar endsAt={state.phaseEndsAt} totalMs={state.timing.pick} className="mt-3" color={vibeGradient(r.prompt.vibe, 90)} />
        <p className="mt-2 text-xs font-medium text-muted" aria-live="polite">
          {r.submittedCount} of {participantsCount} players have submitted
        </p>
      </div>

      {!r.youAreParticipant && (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
          <p className="text-lg font-bold">You're spectating</p>
          <p className="max-w-[280px] text-sm text-muted">Sit tight. You'll listen to and rate everyone's picks next.</p>
        </div>
      )}

      {r.youAreParticipant && mine && !changing && (
        <div className="flex flex-1 animate-fade-up flex-col gap-4">
          <div className="flex items-center gap-2 text-accent">
            <IconCheck width={18} height={18} strokeWidth={3} />
            <span className="font-bold">Your pick is locked in</span>
          </div>
          <SongCard title={mine.title} channel={mine.channel} thumbnail={mine.thumbnail} clip={mine} highlight />
          <p className="text-sm text-muted">Waiting for the others. You can still swap it until the timer runs out.</p>
          <Button variant="outline" size="md" onClick={() => setChanging(true)}>
            Change pick
          </Button>
        </div>
      )}

      {showSearch && (
        <div className="flex flex-1 flex-col gap-3">
          <div className="relative">
            <IconSearch className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
            <label htmlFor="song-search" className="sr-only">
              Search for a song or paste a YouTube link
            </label>
            <input
              id="song-search"
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search a song or paste a YouTube link"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="search"
              className="h-14 w-full rounded-full border border-line-strong bg-surface pl-12 pr-12 text-[16px] font-medium placeholder:text-white/35 focus:border-accent focus:outline-none"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                className="absolute right-2 top-2 flex h-10 w-10 items-center justify-center rounded-full text-muted hover:text-white"
              >
                <IconX width={18} height={18} />
              </button>
            )}
          </div>
          {changing && (
            <button type="button" className="self-start text-sm font-semibold text-muted underline-offset-2 hover:underline" onClick={() => setChanging(false)}>
              Keep my current pick
            </button>
          )}

          <div className="flex flex-col gap-2" aria-live="polite" aria-busy={search.kind === 'loading'}>
            {search.kind === 'idle' && (
              <div className="animate-fade-up pt-2">
                <p className="mb-2.5 text-[13px] font-bold uppercase tracking-[0.08em] text-white/60">Need ideas?</p>
                <div className="no-scrollbar -mx-5 flex gap-3 overflow-x-auto px-5 pb-1">
                  {ideas.map((song) => (
                    <button
                      key={song.videoId}
                      type="button"
                      onClick={() => setQuery(`${song.channel.replace(/ Official$/, '')} ${song.title}`)}
                      className="w-[118px] shrink-0 text-left transition-transform active:scale-95"
                    >
                      <span className="block aspect-square overflow-hidden rounded-2xl shadow-lg shadow-black/40">
                        <img src={artUrl(song.videoId)} alt="" loading="lazy" className="h-full w-full scale-[1.35] object-cover" />
                      </span>
                      <span className="mt-1.5 block truncate text-sm font-bold">{song.title}</span>
                      <span className="block truncate text-xs text-muted">{song.channel}</span>
                    </button>
                  ))}
                </div>
                <p className="mt-5 text-center text-sm text-muted">Or search anything on YouTube. Links work too.</p>
              </div>
            )}
            {search.kind === 'loading' && Array.from({ length: 5 }, (_, i) => <SongCardSkeleton key={i} />)}
            {search.kind === 'error' && <div className="py-10 text-center text-sm font-medium text-danger">{search.message}</div>}
            {search.kind === 'done' && search.results.length === 0 && (
              <div className="py-10 text-center text-sm text-muted">No songs found. Try the artist name too.</div>
            )}
            {search.kind === 'done' &&
              search.results.map((res, i) => (
                <div key={res.videoId} className="animate-fade-up" style={{ animationDelay: `${i * 25}ms` }}>
                  <SongCard
                    title={res.title}
                    channel={res.channel}
                    thumbnail={res.thumbnail}
                    durationSec={res.durationSec}
                    action={
                      <button
                        type="button"
                        onClick={() => setSelected(res)}
                        className="min-h-10 rounded-full bg-white px-4 text-sm font-bold text-black transition-transform active:scale-95"
                        aria-label={`Select ${res.title}`}
                      >
                        Select
                      </button>
                    }
                  />
                </div>
              ))}
          </div>
        </div>
      )}

      {selected && (
        <ClipPicker
          result={selected}
          clipLength={state.settings.clipLength}
          onCancel={() => setSelected(null)}
          onConfirm={(song) => void confirm(song)}
        />
      )}
    </div>
  );
}
