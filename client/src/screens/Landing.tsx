import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROOM_CODE_LENGTH } from '@shared/constants';
import { isValidRoomCode, normalizeRoomCode } from '@shared/engine/roomCode';
import { Button } from '../components/Button';
import { Screen } from '../components/Layout';
import { Logo } from '../components/Logo';
import { useRoom } from '../hooks/useRoom';

const STEPS = [
  ['Host a game', 'Pick the vibes and share a 4-letter code.'],
  ['Get a prompt', 'Everyone gets the same situation to soundtrack.'],
  ['Pick a song', 'Search YouTube and clip the perfect moment.'],
  ['Rate the picks', 'Songs play anonymously. Rate each one 1 to 5.'],
  ['Crown the winner', 'Highest average takes the round. Best taste wins.'],
] as const;

export function Landing() {
  const navigate = useNavigate();
  const { notice, setNotice } = useRoom();
  const [code, setCode] = useState('');
  const valid = isValidRoomCode(code);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setNotice(null);
    navigate(`/lobby/${code}`);
  };

  return (
    <Screen>
      <div className="flex flex-1 flex-col">
        <div className="flex animate-fade-up flex-col items-center pt-14 pb-10 text-center">
          <Logo />
          <p className="mt-4 max-w-[280px] text-[15px] leading-relaxed text-muted">
            The party game where your music taste goes on trial.
          </p>
        </div>

        {notice && (
          <div className="mb-4 animate-fade-up rounded-2xl border border-danger/30 bg-danger/10 px-4 py-3 text-center text-sm font-medium text-danger" role="alert">
            {notice}
          </div>
        )}

        <form onSubmit={submit} className="flex animate-fade-up flex-col gap-3" style={{ animationDelay: '60ms' }}>
          <label htmlFor="code" className="sr-only">
            Enter room code
          </label>
          <input
            id="code"
            value={code}
            onChange={(e) => setCode(normalizeRoomCode(e.target.value))}
            placeholder="Enter Code"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="characters"
            spellCheck={false}
            inputMode="text"
            maxLength={ROOM_CODE_LENGTH + 2}
            className="tabular h-[72px] w-full rounded-2xl border border-line-strong bg-surface text-center text-[34px] font-extrabold uppercase tracking-[0.35em] placeholder:text-[22px] placeholder:font-bold placeholder:tracking-[0.06em] placeholder:text-white/30 focus:border-accent focus:outline-none"
          />
          <Button type="submit" disabled={!valid}>
            Join game
          </Button>
          <div className="my-1 flex items-center gap-3 text-xs font-semibold uppercase tracking-widest text-white/30" aria-hidden="true">
            <span className="h-px flex-1 bg-white/10" /> or <span className="h-px flex-1 bg-white/10" />
          </div>
          <Button variant="secondary" onClick={() => navigate('/host')}>
            Host game
          </Button>
        </form>

        <section className="mt-12 animate-fade-up" style={{ animationDelay: '120ms' }} aria-labelledby="how">
          <h2 id="how" className="mb-4 text-[13px] font-bold uppercase tracking-[0.08em] text-white/90">
            How to play
          </h2>
          <ol className="flex flex-col gap-3">
            {STEPS.map(([title, body], i) => (
              <li key={title} className="flex gap-3.5">
                <span className="tabular flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/15 text-sm font-extrabold text-accent">
                  {i + 1}
                </span>
                <div className="pt-0.5">
                  <div className="font-bold">{title}</div>
                  <div className="text-sm leading-snug text-muted">{body}</div>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <footer className="mt-auto flex justify-center gap-5 pt-12 pb-2 text-xs text-white/40">
          <a href="#privacy" className="hover:text-white/70" onClick={(e) => e.preventDefault()}>
            Privacy
          </a>
          <a href="#feedback" className="hover:text-white/70" onClick={(e) => e.preventDefault()}>
            Feedback
          </a>
          <span>No sign-up. Free forever.</span>
        </footer>
      </div>
    </Screen>
  );
}
