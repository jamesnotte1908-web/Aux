import type { PublicPlayer } from '@shared/types';
import { cx } from '../lib/format';
import { Avatar } from './Avatar';
import { IconBoot, IconBot, IconCrown } from './icons';

export function PlayerList({
  players,
  you,
  isHost,
  votedKick,
  onKick,
  showScores,
}: {
  players: PublicPlayer[];
  you: string;
  isHost: boolean;
  votedKick: string[];
  onKick?: (id: string) => void;
  showScores?: boolean;
}) {
  const connectedHumans = players.filter((x) => x.status !== 'left' && x.connected && !x.isBot).length;
  return (
    <ul className="flex flex-col gap-2">
      {players.map((p, i) => {
        const offline = !p.connected && !p.isBot;
        const voted = votedKick.includes(p.id);
        const canKick = onKick && p.id !== you;
        const others = connectedHumans - (p.connected && !p.isBot ? 1 : 0);
        const needed = Math.floor(others / 2) + 1;
        return (
          <li
            key={p.id}
            className="flex min-h-14 animate-fade-up items-center gap-3 rounded-2xl border border-white/[0.07] bg-surface/75 px-3 py-2 backdrop-blur-xl"
            style={{ animationDelay: `${Math.min(i, 8) * 30}ms` }}
          >
            <div className="relative">
              <Avatar id={p.id} name={p.name} dim={offline || p.status !== 'active'} />
              <span
                className={cx(
                  'absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-[2.5px] border-surface',
                  offline ? 'bg-neutral-500' : 'bg-accent',
                )}
                aria-label={offline ? 'disconnected' : 'connected'}
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className={cx('flex items-center gap-1.5 truncate font-semibold', offline && 'text-muted')}>
                <span className="truncate">{p.name}</span>
                {p.isHost && <IconCrown width={16} height={16} className="shrink-0 text-amber-300" aria-label="host" />}
                {p.id === you && <span className="shrink-0 text-xs font-medium text-muted">(you)</span>}
              </div>
              <div className="flex items-center gap-1 text-xs text-muted">
                {p.isBot && !offline && p.status !== 'eliminated' && <IconBot width={13} height={13} />}
                {offline ? 'Reconnecting…' : p.status === 'eliminated' ? 'Eliminated · spectating' : p.isBot ? 'Bot' : <span className="font-semibold text-accent">Ready</span>}
                {p.kickVotes > 0 && !isHost && ` · ${p.kickVotes}/${needed} kick votes`}
              </div>
            </div>
            {showScores && <span className="tabular text-lg font-bold">{p.totalScore.toFixed(1)}</span>}
            {canKick && (
              <button
                type="button"
                onClick={() => onKick(p.id)}
                aria-label={isHost ? `Kick ${p.name}` : voted ? `Withdraw kick vote for ${p.name}` : `Vote to kick ${p.name}`}
                className={cx(
                  'flex h-10 items-center gap-1 rounded-full px-3 text-xs font-semibold transition-colors',
                  voted ? 'bg-danger/20 text-danger' : 'text-muted hover:bg-white/[0.06] hover:text-white',
                )}
              >
                <IconBoot width={15} height={15} />
                {isHost ? 'Kick' : voted ? 'Voted' : 'Vote kick'}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
