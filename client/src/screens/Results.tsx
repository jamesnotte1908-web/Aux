import type { ClientState } from '@shared/types';
import { Avatar } from '../components/Avatar';
import { useBackdrop } from '../components/Backdrop';
import { CountdownText } from '../components/Countdown';
import { IconCrown } from '../components/icons';
import { cx, oneDecimal } from '../lib/format';
import { VIBE_COLORS, artUrl, vibeGradient } from '../lib/vibes';

export function Results({ state }: { state: ClientState }) {
  const r = state.round!;
  const o = r.outcome!;
  const winnerEntry = o.entries.find((e) => o.roundWinners.includes(e.playerId) && e.song);
  useBackdrop(winnerEntry?.song?.videoId ?? null, r.prompt.vibe);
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

      {winnerEntry?.song && o.roundWinners.length === 1 && (
        <div
          className="relative animate-pop overflow-hidden rounded-3xl p-[2px]"
          style={{ background: vibeGradient(r.prompt.vibe), boxShadow: `0 18px 50px -18px ${VIBE_COLORS[r.prompt.vibe].from}` }}
        >
          <div className="relative overflow-hidden rounded-[22px] bg-bg">
            <img src={artUrl(winnerEntry.song.videoId)} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-md" />
            <div className="absolute inset-0 bg-gradient-to-r from-bg/90 via-bg/60 to-bg/30" />
            <div className="relative flex items-center gap-4 p-3.5">
              <div className="relative h-[84px] w-[84px] shrink-0 overflow-hidden rounded-2xl shadow-xl shadow-black/50">
                <img src={artUrl(winnerEntry.song.videoId)} alt="" className="h-full w-full scale-[1.35] object-cover" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-black uppercase tracking-[0.12em] text-white/70">Winning pick</p>
                <p className="mt-0.5 line-clamp-2 text-[17px] font-extrabold leading-tight">{winnerEntry.song.title}</p>
                <p className="mt-1 flex items-center gap-1.5 truncate text-[13px] text-white/70">
                  <Avatar id={winnerEntry.playerId} name={winnerEntry.name} size={18} /> {winnerEntry.name}
                </p>
              </div>
              <div className="text-gradient tabular text-[34px] font-black leading-none" style={{ backgroundImage: vibeGradient(r.prompt.vibe, 180) }}>
                {oneDecimal(winnerEntry.score)}
              </div>
            </div>
          </div>
        </div>
      )}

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
                won ? 'border-accent/70 bg-accent/[0.12] backdrop-blur-xl' : out ? 'border-danger/40 bg-danger/[0.1] backdrop-blur-xl' : 'border-white/[0.07] bg-surface/75 backdrop-blur-xl',
              )}
              style={{ animationDelay: `${(o.entries.length - 1 - i) * 220}ms` }}
            >
              <div className="flex items-center gap-3">
                <span className={cx('tabular w-5 text-center text-sm font-extrabold', won ? 'text-accent' : 'text-muted')}>{i + 1}</span>
                <div className={cx('relative shrink-0', out && 'opacity-50 grayscale')}>
                  {e.song ? (
                    <span className="block h-11 w-11 overflow-hidden rounded-xl">
                      <img src={artUrl(e.song.videoId)} alt="" loading="lazy" className="h-full w-full scale-[1.35] object-cover" />
                    </span>
                  ) : (
                    <span className="block h-11 w-11 rounded-xl bg-white/[0.06]" />
                  )}
                  <span className="absolute -bottom-1.5 -right-1.5 rounded-full ring-2 ring-bg">
                    <Avatar id={e.playerId} name={e.name} size={20} />
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className={cx('truncate font-bold', out && 'line-through decoration-danger/70')}>{e.name}</span>
                    {won && <IconCrown width={15} height={15} className="shrink-0 text-accent" />}
                  </div>
                  <div className="truncate text-[13px] text-muted">
                    {out && <span className="mr-1.5 font-bold uppercase tracking-wide text-danger">Out</span>}
                    {e.song ? e.song.title : 'Ran out of time'}
                  </div>
                </div>
                <div className="w-14 text-right">
                  {e.submitted ? (
                    <>
                      <div className={cx('tabular text-[26px] font-black leading-none', won && 'text-accent', out && 'text-danger')}>
                        {oneDecimal(e.score)}
                      </div>
                      <div className="text-[11px] text-muted">
                        {e.ratingCount} {e.ratingCount === 1 ? 'vote' : 'votes'}
                      </div>
                    </>
                  ) : (
                    <div className={cx('text-[13px] font-bold', out ? 'text-danger' : 'text-white/40')}>No pick</div>
                  )}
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
          <ol className="overflow-hidden rounded-2xl border border-white/[0.07] bg-surface/75 backdrop-blur-xl">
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
