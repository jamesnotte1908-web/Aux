import { IconBot, IconMinus, IconPlus } from './icons';
import { Card } from './Layout';

interface Props {
  count: number;
  canAdd: boolean;
  onAdd: () => void;
  onRemove: () => void;
  busy?: boolean;
}

/** "Bots: − 2 +" control. Bots pick songs and rate like players. */
export function BotStepper({ count, canAdd, onAdd, onRemove, busy }: Props) {
  const btn =
    'flex h-11 w-11 items-center justify-center rounded-full bg-white/[0.08] text-white transition-transform active:scale-90 disabled:opacity-30';
  return (
    <Card className="flex items-center gap-3 px-4 py-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-muted">
        <IconBot width={20} height={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">Bots</span>
        <span className="block text-[13px] leading-snug text-muted">Pick songs and rate like players. Play solo or fill a room.</span>
      </span>
      <div className="flex shrink-0 items-center gap-1.5">
        <button type="button" className={btn} onClick={onRemove} disabled={busy || count === 0} aria-label="Remove a bot">
          <IconMinus width={18} height={18} />
        </button>
        <span className="tabular w-6 text-center text-lg font-extrabold" aria-live="polite" aria-label={`${count} bots`}>
          {count}
        </span>
        <button type="button" className={btn} onClick={onAdd} disabled={busy || !canAdd} aria-label="Add a bot">
          <IconPlus width={18} height={18} />
        </button>
      </div>
    </Card>
  );
}
