import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ClientState, Settings } from '@shared/types';
import { BotStepper } from '../components/BotStepper';
import { Button } from '../components/Button';
import { IconCheck, IconCopy, IconGlobe, IconShare } from '../components/icons';
import { CountdownText } from '../components/Countdown';
import { Card, Pill, Screen } from '../components/Layout';
import { Equalizer, Logo } from '../components/Logo';
import { ArtWall } from '../components/ArtWall';
import { artForVibe, vibeGradient } from '../lib/vibes';
import { VIBES, VIBE_LABELS } from '@shared/constants';
import { PlayerList } from '../components/PlayerList';
import { SectionTitle, SettingsForm, settingsSummary } from '../components/SettingsForm';
import { Sheet } from '../components/Sheet';
import { useBackdrop } from '../components/Backdrop';
import { useRoom } from '../hooks/useRoom';
import { cx } from '../lib/format';

/** How long someone waits alone in a public lobby before we offer bots, and how many seats bots fill. */
const ALONE_OFFER_MS = 15_000;
const BOT_FILL_TO = 4;

export function Lobby({ state }: { state: ClientState }) {
  const { send, leave, toast } = useRoom();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Settings>(state.settings);
  const [copied, setCopied] = useState(false);
  const [botBusy, setBotBusy] = useState(false);
  const [starting, setStarting] = useState(false);
  useBackdrop(null);

  const isHost = state.you === state.hostId;
  const lobbyArt = useMemo(() => {
    const v = state.settings.vibeMode === 'custom' && state.settings.vibes.length ? state.settings.vibes : null;
    return v ? [...new Set(v.flatMap((x) => artForVibe(x)))] : artForVibe(null);
  }, [state.settings.vibeMode, state.settings.vibes]);
  const present = state.players.filter((p) => p.status !== 'left');
  const missing = Math.max(0, state.minPlayers - present.length);
  const botCount = present.filter((p) => p.isBot).length;
  const full = present.length >= state.maxPlayers;
  const humansHere = present.filter((p) => !p.isBot && p.connected).length;
  // Public room with nobody else around for a while: offer to just play with bots.
  const alone = state.isPublic && isHost && humansHere <= 1;
  const [waitedLong, setWaitedLong] = useState(false);
  useEffect(() => {
    setWaitedLong(false);
    if (!alone) return;
    const t = setTimeout(() => setWaitedLong(true), ALONE_OFFER_MS);
    return () => clearTimeout(t);
  }, [alone]);

  const playWithBots = async () => {
    setStarting(true);
    const need = Math.max(0, BOT_FILL_TO - present.length);
    for (let i = 0; i < need; i++) if (!(await send('bot:add'))) break;
    if (!(await send('game:start'))) setStarting(false);
  };

  const botAction = async (event: 'bot:add' | 'bot:remove', times = 1) => {
    setBotBusy(true);
    for (let i = 0; i < times; i++) if (!(await send(event))) break;
    setBotBusy(false);
  };
  const link = `${window.location.origin}/lobby/${state.code}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast(`Share this code: ${state.code}`, 'info');
    }
  };
  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: state.appName, text: `Join my ${state.appName} game with code ${state.code}`, url: link });
        return;
      } catch {
        /* cancelled */
      }
    }
    await copy();
  };

  return (
    <Screen>
      <header className="flex items-center justify-between py-3">
        <Logo size="sm" />
        <button
          type="button"
          onClick={() => {
            leave();
            navigate('/');
          }}
          className="min-h-10 rounded-full px-3 text-sm font-semibold text-muted hover:bg-white/[0.06] hover:text-white"
        >
          Leave
        </button>
      </header>

      <div className="flex animate-fade-up flex-col gap-5 pb-48 pt-2">
        <Card className="relative overflow-hidden px-5 py-5 text-center">
          <ArtWall ids={lobbyArt} columns={5} speed={80} className="opacity-25" />
          <div className="absolute inset-0 bg-gradient-to-b from-surface/40 via-surface/70 to-surface/95" aria-hidden="true" />
          <div
            className="absolute inset-0"
            aria-hidden="true"
            style={{ background: 'radial-gradient(70% 60% at 50% 0%, rgba(30,215,96,0.25), transparent 70%)' }}
          />
          <div className="relative">
          {state.isPublic && (
            <p className="mx-auto mb-3 flex w-fit items-center gap-1.5 rounded-full bg-accent/15 px-3 py-1 text-xs font-bold text-accent">
              <IconGlobe width={14} height={14} /> Public room · randoms can join
            </p>
          )}
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-white/70">Room code</p>
          <p className="tabular mt-1 text-[60px] font-black leading-none tracking-[0.18em] drop-shadow-[0_4px_30px_rgba(30,215,96,0.45)]" aria-label={`Room code ${state.code.split('').join(' ')}`}>
            {state.code}
          </p>
          <div className="mt-4 flex gap-2">
            <Button variant="ghost" size="md" onClick={copy} aria-label="Copy invite link">
              {copied ? <IconCheck width={18} height={18} /> : <IconCopy width={18} height={18} />}
              {copied ? 'Copied' : 'Copy link'}
            </Button>
            <Button variant="ghost" size="md" onClick={share}>
              <IconShare width={18} height={18} /> Share
            </Button>
          </div>
          </div>
        </Card>

        <section>
          <div className="mb-2 flex min-h-10 items-center justify-between">
            <SectionTitle title="Settings" flush />
            {isHost && (
              <button
                type="button"
                className="-mr-3 min-h-10 rounded-full px-3 text-sm font-semibold text-accent hover:bg-accent/10"
                onClick={() => {
                  setDraft(state.settings);
                  setEditing(true);
                }}
              >
                Edit
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {settingsSummary(state.settings).map((s) => {
              const vibe = VIBES.find((v) => VIBE_LABELS[v].label === s);
              return vibe ? (
                <span key={s} className="rounded-full px-3 py-1.5 text-[13px] font-extrabold text-black" style={{ background: vibeGradient(vibe) }}>
                  {s}
                </span>
              ) : (
                <Pill key={s}>{s}</Pill>
              );
            })}
          </div>
        </section>

        <section>
          <div className="mb-2 flex min-h-10 items-center justify-between">
            <SectionTitle title="Players" flush />
            <span className="tabular text-sm font-semibold text-muted">
              {present.length}/{state.maxPlayers}
            </span>
          </div>
          <PlayerList
            players={present}
            you={state.you}
            isHost={isHost}
            votedKick={state.youVotedKick}
            onKick={(targetId) => void send('player:kick', { targetId })}
          />
          {isHost && (
            <div className="mt-3">
              <BotStepper
                count={botCount}
                canAdd={!full}
                busy={botBusy}
                onAdd={() => void botAction('bot:add')}
                onRemove={() => void botAction('bot:remove')}
              />
            </div>
          )}
        </section>
      </div>

      <div className="pb-safe fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-bg via-bg/95 to-transparent pt-10">
        <div className="px-safe mx-auto max-w-md">
          {state.isPublic && (
            <p className="mb-2.5 flex items-center justify-center gap-2 text-center text-sm font-semibold" role="status">
              {state.phaseEndsAt ? (
                <>
                  <span className="h-2 w-2 animate-pulse-soft rounded-full bg-accent" />
                  Starting in <CountdownText endsAt={state.phaseEndsAt} className="font-black text-accent" />
                </>
              ) : (
                <>
                  <Equalizer height={14} barWidth={3} gap={2} />
                  <span className="text-muted">Looking for randoms…</span>
                </>
              )}
            </p>
          )}
          {alone && waitedLong ? (
            <div className="animate-pop">
              <Button onClick={() => void playWithBots()} disabled={starting}>
                {starting ? 'Starting…' : 'Play with bots now'}
              </Button>
              <p className="mt-2 min-h-6 text-center text-xs text-muted">No one around yet. Randoms who tap Quick play can join the next game.</p>
            </div>
          ) : isHost ? (
            <>
              <Button
                onClick={async () => {
                  setStarting(true);
                  if (!(await send('game:start'))) setStarting(false);
                }}
                disabled={missing > 0 || starting}
              >
                {starting ? 'Starting…' : 'Start game'}
              </Button>
              <p className={cx('mt-2 flex min-h-6 items-center justify-center gap-1 text-center text-xs text-muted', missing === 0 && 'invisible')}>
                Need {state.minPlayers} players ({missing} more) ·
                <button
                  type="button"
                  disabled={botBusy || missing === 0}
                  onClick={() => void botAction('bot:add', missing)}
                  className="font-semibold text-accent underline-offset-2 hover:underline"
                >
                  Add {missing} {missing === 1 ? 'bot' : 'bots'}
                </button>
              </p>
            </>
          ) : (
            <div className="flex min-h-14 items-center justify-center gap-2 rounded-full bg-white/[0.06] font-semibold text-muted">
              <Equalizer height={16} barWidth={3} gap={2} />
              {state.isPublic ? 'Hang tight, the game starts on its own' : 'Waiting for the host to start…'}
            </div>
          )}
        </div>
      </div>

      {editing && (
        <Sheet title="Game settings" onClose={() => setEditing(false)}>
          <SettingsForm value={draft} onChange={setDraft} />
          <div className="mt-6 pb-2">
            <Button
              onClick={async () => {
                if (await send('room:settings', { settings: draft })) setEditing(false);
              }}
            >
              Save settings
            </Button>
          </div>
        </Sheet>
      )}
    </Screen>
  );
}
