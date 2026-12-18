import { VIBE_LABELS } from '@shared/constants';
import type { ClientState } from '@shared/types';
import { useVibeBackdrop } from '../components/Backdrop';
import { VIBE_COLORS, vibeGradient } from '../lib/vibes';
import { Countdown } from '../components/Countdown';
import { IconSkip } from '../components/icons';
import { Avatar } from '../components/Avatar';
import { SoundUnlock } from './Lobby';
import { useRoom } from '../hooks/useRoom';
import { cx } from '../lib/format';

export function Prompt({ state }: { state: ClientState }) {
  const r = state.round!;
  const { send } = useRoom();
  useVibeBackdrop(r.prompt.vibe);
  const more = Math.max(0, r.skipNeeded - r.skipVotes);
  const participants = state.players.filter((p) => r.participants.includes(p.id));

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col items-center justify-center gap-7 py-6 text-center">
        <Countdown endsAt={state.phaseEndsAt} totalMs={state.timing.prompt} label="sec" colors={VIBE_COLORS[r.prompt.vibe]} />
        <div key={r.prompt.text} className="flex animate-pop flex-col items-center gap-4">
          <span
            className="rounded-full px-4 py-1.5 text-[13px] font-black uppercase tracking-[0.08em] text-black shadow-lg"
            style={{ background: vibeGradient(r.prompt.vibe), boxShadow: `0 8px 28px -8px ${VIBE_COLORS[r.prompt.vibe].from}` }}
          >
            {VIBE_LABELS[r.prompt.vibe].label}
          </span>
          <h1 className="text-balance text-[32px] font-black leading-[1.12] tracking-[-0.02em] drop-shadow-[0_2px_24px_rgba(0,0,0,0.6)]" aria-live="polite">
            {r.prompt.text}
          </h1>
          <p className="text-sm text-muted">
            {r.youAreParticipant ? 'Start thinking. Song picks open when the timer ends.' : "You're spectating this round. You'll rate the picks."}
          </p>
        </div>
        {r.isSuddenDeath && (
          <div className="flex flex-wrap justify-center gap-2">
            {participants.map((p) => (
              <span key={p.id} className="flex items-center gap-1.5 rounded-full bg-danger/15 py-1 pl-1 pr-3 text-sm font-semibold">
                <Avatar id={p.id} name={p.name} size={24} /> {p.name}
              </span>
            ))}
          </div>
        )}
      </div>
      <div className="flex flex-col gap-3 pb-2">
        <SoundUnlock compact />
        <button
          type="button"
          onClick={() => void send('prompt:skip')}
          disabled={r.skipsLeft <= 0}
          aria-pressed={r.youVotedSkip}
          className={cx(
            'flex min-h-14 w-full items-center justify-center gap-2 rounded-full border font-bold transition-[transform,background-color] duration-150 active:scale-[0.97] disabled:opacity-35',
            r.youVotedSkip ? 'border-white bg-white text-black' : 'border-line-strong text-white hover:bg-white/[0.06]',
          )}
        >
          <IconSkip width={18} height={18} />
          {r.skipsLeft <= 0
            ? 'No skips left this round'
            : r.youVotedSkip
              ? `Voted to skip (${more} more needed)`
              : `Skip prompt (${more} more needed)`}
        </button>
      </div>
    </div>
  );
}
