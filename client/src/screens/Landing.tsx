import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ROOM_CODE_LENGTH, VIBES, VIBE_LABELS } from '@shared/constants';
import { isValidRoomCode, normalizeRoomCode } from '@shared/engine/roomCode';
import { ArtWall } from '../components/ArtWall';
import { Avatar } from '../components/Avatar';
import { usePlainBackdrop } from '../components/Backdrop';
import { Button } from '../components/Button';
import { IconBolt, IconCrown } from '../components/icons';
import { Screen } from '../components/Layout';
import { Equalizer, Logo } from '../components/Logo';
import { useRoom } from '../hooks/useRoom';
import { isFreshVisit } from '../lib/session';
import { apiUrl } from '../lib/config';
import { useSocket } from '../hooks/useSocket';
import { storedRoom } from '../lib/storage';
import { artForVibe, artUrl, vibeGradient } from '../lib/vibes';

const STEPS = [
  ['Host', 'Pick the vibes, share a 4-letter code.'],
  ['Prompt', 'Everyone gets the same situation to soundtrack.'],
  ['Pick', 'Search YouTube and clip the perfect 20 seconds.'],
  ['Rate', 'Songs play anonymously. Rate each one 1 to 5.'],
  ['Win', 'Highest average takes the round. Best taste wins.'],
] as const;

const SAMPLE = [
  { id: 'OPf0YbXqDm0', title: 'Uptown Funk', who: 'Maya', score: '4.8' },
  { id: 'btPJPFnesV4', title: 'Eye of the Tiger', who: 'Jules', score: '4.1' },
  { id: '9bZkp7q19f0', title: 'Gangnam Style', who: 'Theo', score: '2.6' },
];

const HERO_ART = artForVibe(null);

function VibeMarquee() {
  const items = [...VIBES, ...VIBES];
  return (
    <div className="relative overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]" aria-hidden="true">
      <div className="flex w-max animate-marquee gap-2">
        {items.map((v, i) => (
          <span
            key={i}
            className="whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13px] font-extrabold text-black shadow-lg shadow-black/30"
            style={{ background: vibeGradient(v) }}
          >
            {VIBE_LABELS[v].label}
          </span>
        ))}
      </div>
    </div>
  );
}

function SampleRound() {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-surface/80 p-4 backdrop-blur-md">
      <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full opacity-40 blur-3xl" style={{ background: vibeGradient('hype') }} />
      <div className="relative flex items-center justify-between">
        <span className="rounded-full px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-black" style={{ background: vibeGradient('hype') }}>
          Hype / DJ
        </span>
        <span className="text-xs font-semibold text-white/50">Example round</span>
      </div>
      <p className="relative mt-3 text-[19px] font-extrabold leading-snug tracking-tight">“Walking into the party like you own the place”</p>
      <ol className="relative mt-4 flex flex-col gap-2">
        {SAMPLE.map((s, i) => (
          <li key={s.id} className="flex items-center gap-3 rounded-2xl bg-white/[0.04] p-2 pr-3">
            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl">
              <img src={artUrl(s.id)} alt="" className="h-full w-full scale-[1.35] object-cover" loading="lazy" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 truncate text-[15px] font-bold">
                {s.title}
                {i === 0 && <IconCrown width={15} height={15} className="shrink-0 text-amber-300" />}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                <Avatar id={s.who} name={s.who} size={16} /> {s.who}
              </div>
            </div>
            <span className={i === 0 ? 'text-gradient text-xl font-black' : 'text-xl font-black text-white/70'} style={i === 0 ? { backgroundImage: vibeGradient(null) } : undefined}>
              {s.score}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function Landing() {
  const navigate = useNavigate();
  const { notice, setNotice, state, leave, quickPlay, toast } = useRoom();
  const { connected } = useSocket();
  const [finding, setFinding] = useState(false);
  const online = usePublicStats();

  const findGame = async () => {
    setFinding(true);
    setNotice(null);
    const res = await quickPlay();
    setFinding(false);
    if (res.ok) navigate(`/lobby/${res.code}`);
    else toast(res.error);
  };
  const [code, setCode] = useState('');
  const [dismissed, setDismissed] = useState(false);
  const valid = isValidRoomCode(code);
  usePlainBackdrop();

  // Still in a game (closed the tab, reloaded, or tapped Back): reopening the site goes straight
  // back in; navigating here inside the app offers a way back instead.
  const resumeCode = dismissed ? null : (state?.code ?? storedRoom.get());
  useEffect(() => {
    const saved = storedRoom.get();
    if (saved && isFreshVisit()) navigate(`/lobby/${saved}`, { replace: true });
  }, [navigate]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setNotice(null);
    navigate(`/lobby/${code}`);
  };

  return (
    <Screen className="!pt-0">
      <section className="relative -mx-5 mb-2 flex h-[min(54dvh,440px)] min-h-[330px] flex-col justify-end overflow-hidden pb-5">
        <ArtWall ids={HERO_ART} columns={5} speed={55} className="opacity-60" />
        <div className="absolute inset-0 bg-gradient-to-b from-bg/40 via-bg/50 to-bg" />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(70% 45% at 10% 10%, rgba(255,46,136,0.35), transparent 70%), radial-gradient(70% 45% at 95% 30%, rgba(30,215,96,0.28), transparent 70%)',
          }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-2/3"
          style={{ background: 'radial-gradient(60% 50% at 50% 55%, rgba(10,10,10,0.75), transparent 75%)' }}
        />
        <div className="relative flex animate-fade-up flex-col items-center px-5 text-center">
          <Logo size="xl" />
          <p className="mt-3 text-[17px] font-semibold text-white/80">
            Your music taste, <span className="text-gradient font-extrabold" style={{ backgroundImage: vibeGradient('hype', 90) }}>on trial.</span>
          </p>
        </div>
        <div className="relative mt-6">
          <VibeMarquee />
        </div>
      </section>

      <div className="flex flex-1 flex-col">
        {notice && (
          <div className="mb-4 animate-fade-up rounded-2xl border border-danger/30 bg-danger/10 px-4 py-3 text-center text-sm font-medium text-danger" role="alert">
            {notice}
          </div>
        )}

        {resumeCode && (
          <div className="mb-5 flex animate-fade-up items-center gap-3 rounded-2xl border border-accent/30 bg-accent/10 p-3 pl-4 backdrop-blur-md">
            <Equalizer height={20} barWidth={3.5} gap={2.5} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">You're still in a game</p>
              <button
                type="button"
                className="text-xs font-semibold text-muted underline-offset-2 hover:underline"
                onClick={() => {
                  leave();
                  setDismissed(true);
                }}
              >
                Leave room {resumeCode}
              </button>
            </div>
            <button
              type="button"
              className="min-h-11 rounded-full bg-accent px-5 text-sm font-extrabold text-black transition-transform active:scale-95"
              onClick={() => navigate(`/lobby/${resumeCode}`)}
            >
              Rejoin
            </button>
          </div>
        )}

        <div className="flex animate-fade-up flex-col gap-2" style={{ animationDelay: '30ms' }}>
          <button
            type="button"
            onClick={() => void findGame()}
            disabled={finding || !connected}
            className="glow-accent relative flex min-h-[68px] items-center gap-3.5 overflow-hidden rounded-2xl px-5 text-left text-black transition-transform active:scale-[0.98] disabled:opacity-70"
            style={{ background: 'linear-gradient(110deg, #1ed760 0%, #5dffa0 45%, #ffc83d 100%)' }}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black/85 text-[#5dffa0]">
              <IconBolt width={20} height={20} fill="currentColor" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-black leading-tight">{finding ? 'Finding a game…' : 'Quick play'}</span>
              <span className="block text-[13px] font-semibold text-black/65">Play with randoms right now</span>
            </span>
            {online !== null && online.playersOnline > 0 && (
              <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-black/80 px-2.5 py-1 text-xs font-bold text-white">
                <span className="h-2 w-2 animate-pulse-soft rounded-full bg-accent" />
                {online.playersOnline} online
              </span>
            )}
          </button>
        </div>

        <div className="my-4 flex items-center gap-3 text-xs font-semibold uppercase tracking-widest text-white/30" aria-hidden="true">
          <span className="h-px flex-1 bg-white/10" /> or play with friends <span className="h-px flex-1 bg-white/10" />
        </div>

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
            className="tabular h-[72px] w-full rounded-2xl border border-white/10 bg-white/[0.05] text-center text-[34px] font-extrabold uppercase tracking-[0.35em] backdrop-blur-md placeholder:text-[22px] placeholder:font-bold placeholder:tracking-[0.06em] placeholder:text-white/30 focus:border-accent focus:bg-white/[0.07] focus:outline-none"
          />
          <Button type="submit" disabled={!valid}>
            Join game
          </Button>
          <div className="my-1 flex items-center gap-3 text-xs font-semibold uppercase tracking-widest text-white/30" aria-hidden="true">
            <span className="h-px flex-1 bg-white/10" /> or <span className="h-px flex-1 bg-white/10" />
          </div>
          <Button variant="secondary" onClick={() => navigate('/host')}>
            Host a game
          </Button>
          <p className="text-center text-xs text-white/40">Play solo with bots or with up to 12 friends.</p>
        </form>

        <section className="mt-10 animate-fade-up" style={{ animationDelay: '120ms' }} aria-labelledby="how">
          <h2 id="how" className="mb-3 text-[13px] font-bold uppercase tracking-[0.1em] text-white/60">
            How it plays
          </h2>
          <SampleRound />
          <ol className="mt-5 grid grid-cols-1 gap-2.5">
            {STEPS.map(([title, body], i) => (
              <li key={title} className="flex items-center gap-3.5">
                <span
                  className="tabular flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-black text-black"
                  style={{ background: vibeGradient(VIBES[(i * 3) % VIBES.length]!) }}
                >
                  {i + 1}
                </span>
                <div>
                  <span className="font-extrabold">{title}.</span> <span className="text-[15px] text-muted">{body}</span>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <footer className="mt-auto flex justify-center gap-5 pt-12 pb-2 text-xs text-white/40">
          <span>No sign-up. Free forever.</span>
        </footer>
      </div>
    </Screen>
  );
}

/** Live count of people playing (refreshed every 20s), or null before the first answer. */
function usePublicStats(): { playersOnline: number; openRooms: number } | null {
  const [stats, setStats] = useState<{ playersOnline: number; openRooms: number } | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch(apiUrl('/api/public'))
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => alive && d && typeof d.playersOnline === 'number' && setStats(d))
        .catch(() => {});
    load();
    const id = setInterval(load, 20_000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);
  return stats;
}
