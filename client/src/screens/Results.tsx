import type { ClientState, ResultEntry } from '@shared/types';
import { Avatar } from '../components/Avatar';
import { useBackdrop } from '../components/Backdrop';
import { CountdownText } from '../components/Countdown';
import { IconCrown } from '../components/icons';
import { cx, oneDecimal } from '../lib/format';

function Histogram({ h }: { h: ResultEntry['histogram'] }) {
  const max = Math.max(1, ...h);
  return (
    <div className="flex h-6 items-end gap-[3px]" aria-hidden="true">
      {h.map((count, i) => (
        <span key={i} className="w-1.5 rounded-sm bg-white/25" style={{ height: `${Math.max(8, (count / max) * 100)}%`, opacity: count ? 1 : 0.35 }} />
      ))}
    </div>
  );
}

export function Results({ state }: { state: ClientState }) {
  const r = state.round!;
  const o = r.outcome!;
  const winnerEntry = o.entries.find((e) => o.roundWinners.includes(e.playerId) && e.song);
  useBackdrop(winnerEntry?.song?.videoId ?? null);
  const byId = new Map(state.players.map((p) => [p.id, p]));
  const remaining = state.players.filter((p) => p.status === 'active');
  const knockout = state.settings.mode === 'knockout';
  const leaderboard = [...state.players].filter((p) => p.status !== 'left').sort((a, b) => b.totalScore - a.totalScore);
  const nextLabel = o.gameWinners ? 'Final results in' : o.suddenDeath.length ? 'Sudden death in' : 'Next round in';

  return (
    <div className="flex flex-1 flex-col gap-4 pb-6">
      <div>
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold uppercase tracking-[0.1em] text-muted">Round {r.number} results</p>
          <span className="rounded-full bg-white/[0.07] px-3 py-1 text-xs font-semibold text-muted">
            {nextLabel} <CountdownText endsAt={state.phaseEndsAt} className="font-extrabold text-white" />
          </span>
        </div>
        <h1 className="mt-2 text-balance text-[26px] font-extrabold leading-tight tracking-tight">
            {o.roundWinners.length > 1
              ? 'Tied at the top!'
              : winnerEntry
                ? `${byId.get(winnerEntry.playerId)?.name ?? winnerEntry.name} takes it`
                : 'Nobody picked a song'}
        </h1>
      </div>
      <p className="-mt-2 text-sm text-muted">“{r.prompt.text}”</p>

      {o.note && (
        <div className="rounded-2xl border border-amber-300/30 bg-amber-300/10 px-4 py-2.5 text-sm font-semibold text-amber-200">{o.note}</div>
      )}

      <ol className="flex flex-col gap-2">
        {o.entries.map((e, i) => {
          const won = o.roundWinners.includes(e.playerId);
          const out = o.eliminated.includes(e.playerId);
          return (
            <li
              key={e.playerId}
              className={cx(
                'animate-fade-up rounded-2xl border px-3 py-3',
                won ? 'border-accent/70 bg-accent/[0.1]' : out ? 'border-danger/40 bg-danger/[0.07]' : 'border-line bg-surface/90',
              )}
              style={{ animationDelay: `${(o.entries.length - 1 - i) * 220}ms` }}
            >
              <div className="flex items-center gap-3">
                <span className={cx('tabular w-5 text-center text-sm font-extrabold', won ? 'text-accent' : 'text-muted')}>{i + 1}</span>
                <Avatar id={e.playerId} name={e.name} size={36} dim={out} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className={cx('truncate font-bold', out && 'line-through decoration-danger/70')}>{e.name}</span>
                    {won && <IconCrown width={15} height={15} className="shrink-0 text-accent" />}
                  </div>
                  <div className="truncate text-[13px] text-muted">
                    {out && <span className="mr-1.5 font-bold uppercase tracking-wide text-danger">Out</span>}
                    {e.song ? e.song.title : 'No song submitted'}
                  </div>
                </div>
                {e.song && <Histogram h={e.histogram} />}
                <div className="w-14 text-right">
                  <div className={cx('tabular text-[26px] font-black leading-none', won && 'text-accent', out && 'text-danger')}>
                    {e.submitted ? oneDecimal(e.score) : '0.0'}
                  </div>
                  <div className="text-[11px] text-muted">{e.ratingCount} votes</div>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      {knockout && o.eliminated.length > 0 && (
        <section className="mt-2 rounded-2xl border border-danger/30 bg-danger/[0.08] px-4 py-3">
          <p className="text-xs font-bold uppercase tracking-[0.1em] text-danger">Eliminated this round</p>
          <p className="mt-1 font-bold">{o.eliminated.map((id) => byId.get(id)?.name ?? 'Player').join(', ')}</p>
          {o.eliminated.length > 1 && <p className="mt-0.5 text-xs text-muted">Tied at the cut-off score, so they all go.</p>}
        </section>
      )}

      {knockout ? (
        <section className="mt-2">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.1em] text-muted">
            {o.suddenDeath.length ? 'Into sudden death' : `Still standing (${remaining.length})`}
          </p>
          <div className="flex flex-wrap gap-2">
            {(o.suddenDeath.length ? remaining.filter((p) => o.suddenDeath.includes(p.id)) : remaining).map((p) => (
              <span key={p.id} className="flex items-center gap-1.5 rounded-full bg-white/[0.07] py-1 pl-1 pr-3 text-sm font-semibold">
                <Avatar id={p.id} name={p.name} size={24} /> {p.name}
              </span>
            ))}
          </div>
        </section>
      ) : (
        <section className="mt-2">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.1em] text-muted">Leaderboard</p>
          <ol className="overflow-hidden rounded-2xl border border-line bg-surface/90">
            {leaderboard.map((p, i) => (
              <li key={p.id} className="flex items-center gap-3 border-b border-line px-4 py-2.5 last:border-0">
                <span className="tabular w-4 text-sm font-bold text-muted">{i + 1}</span>
                <span className="flex-1 truncate font-semibold">{p.name}</span>
                <span className="tabular font-extrabold">{p.totalScore.toFixed(2)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
