import { VIBE_LABELS } from '@shared/constants';
import type { ClientState } from '@shared/types';
import { useBackdrop } from '../components/Backdrop';
import { Countdown } from '../components/Countdown';
import { IconSkip } from '../components/icons';
import { Pill } from '../components/Layout';
import { Avatar } from '../components/Avatar';
import { SoundUnlock } from './Lobby';
import { useRoom } from '../hooks/useRoom';
import { cx } from '../lib/format';

export function Prompt({ state }: { state: ClientState }) {
  const r = state.round!;
  const { send } = useRoom();
  useBackdrop(null);
  const more = Math.max(0, r.skipNeeded - r.skipVotes);
  const participants = state.players.filter((p) => r.participants.includes(p.id));

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col items-center justify-center gap-7 py-6 text-center">
        <Countdown endsAt={state.phaseEndsAt} totalMs={state.timing.prompt} label="sec" />
        <div className="flex flex-col items-center gap-4">
          <Pill tone="accent">{VIBE_LABELS[r.prompt.vibe].label}</Pill>
          <h1 className="text-balance text-[30px] font-extrabold leading-[1.15] tracking-tight" aria-live="polite">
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
