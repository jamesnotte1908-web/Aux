import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ClientState, Settings } from '@shared/types';
import { BotStepper } from '../components/BotStepper';
import { Button } from '../components/Button';
import { IconCheck, IconCopy, IconShare, IconSound } from '../components/icons';
import { Card, Pill, Screen } from '../components/Layout';
import { Logo } from '../components/Logo';
import { PlayerList } from '../components/PlayerList';
import { SectionTitle, SettingsForm, settingsSummary } from '../components/SettingsForm';
import { Sheet } from '../components/Sheet';
import { useBackdrop } from '../components/Backdrop';
import { useRoom } from '../hooks/useRoom';
import { useYouTubePlayer } from '../hooks/useYouTubePlayer';
import { cx } from '../lib/format';

export function SoundUnlock({ compact }: { compact?: boolean }) {
  const player = useYouTubePlayer();
  if (player.unlocked) {
    return compact ? null : (
      <Card className="flex items-center gap-3 px-4 py-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent/15 text-accent">
          <IconCheck width={18} height={18} />
        </span>
        <span className="text-sm font-semibold">Sound is on. You're ready.</span>
      </Card>
    );
  }
  return (
    <button
      type="button"
      onClick={player.unlock}
      disabled={!player.ready || player.unlocking}
      className="flex w-full items-center gap-3 rounded-2xl border border-accent/50 bg-accent/[0.1] px-4 py-3.5 text-left transition-transform active:scale-[0.98] disabled:opacity-60"
    >
      <span className="flex h-11 w-11 shrink-0 animate-pulse-soft items-center justify-center rounded-full bg-accent text-black">
        <IconSound />
      </span>
      <span>
        <span className="block font-bold">{player.unlocking ? 'Enabling sound…' : 'Tap to enable sound'}</span>
        <span className="block text-[13px] text-muted">
          {player.apiFailed ? "YouTube player couldn't load" : player.ready ? 'Needed so songs can play on your phone' : 'Loading player…'}
        </span>
      </span>
    </button>
  );
}

export function Lobby({ state }: { state: ClientState }) {
  const { send, leave, toast } = useRoom();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Settings>(state.settings);
  const [copied, setCopied] = useState(false);
  const [botBusy, setBotBusy] = useState(false);
  useBackdrop(null);

  const isHost = state.you === state.hostId;
  const present = state.players.filter((p) => p.status !== 'left');
  const missing = Math.max(0, state.minPlayers - present.length);
  const botCount = present.filter((p) => p.isBot).length;
  const full = present.length >= state.maxPlayers;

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

      <div className="flex animate-fade-up flex-col gap-5 pb-36 pt-2">
        <Card className="px-5 py-5 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted">Room code</p>
          <p className="tabular mt-1 text-[56px] font-black leading-none tracking-[0.18em]" aria-label={`Room code ${state.code.split('').join(' ')}`}>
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
        </Card>

        <SoundUnlock />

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
            {settingsSummary(state.settings).map((s) => (
              <Pill key={s}>{s}</Pill>
            ))}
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
          {isHost ? (
            <>
              <Button onClick={() => void send('game:start')} disabled={missing > 0}>
                Start game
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
              <span className="h-2 w-2 animate-pulse-soft rounded-full bg-accent" />
              Waiting for the host to start…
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
