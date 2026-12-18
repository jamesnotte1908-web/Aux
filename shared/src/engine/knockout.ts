import type { Scored } from './scoring';

export interface KnockoutDecision {
  eliminated: string[];
  /** Non-empty when the next round must be a sudden-death round among these players. */
  suddenDeath: string[];
  /** Non-null when the game is decided. */
  winners: string[] | null;
  note: string | null;
}

/** How many players get cut this round. */
export function cutCount(activeCount: number): number {
  return activeCount >= 8 ? 2 : 1;
}

interface CutResult {
  below: string[];
  atCutoff: string[];
  /** true when the cut would remove everyone. */
  wipeOut: boolean;
}

function computeCut(items: readonly Scored[]): CutResult {
  const sorted = items.slice().sort((a, b) => a.score - b.score);
  const k = cutCount(items.length);
  const cutoff = sorted[Math.min(k, sorted.length) - 1]!.score;
  const below = sorted.filter((s) => s.score < cutoff).map((s) => s.playerId);
  const atCutoff = sorted.filter((s) => s.score === cutoff).map((s) => s.playerId);
  return { below, atCutoff, wipeOut: below.length + atCutoff.length === items.length };
}

function finish(eliminated: string[], all: readonly string[], note: string | null): KnockoutDecision {
  const remaining = all.filter((id) => !eliminated.includes(id));
  return {
    eliminated,
    suddenDeath: [],
    winners: remaining.length === 1 ? remaining : null,
    note,
  };
}

/**
 * Decide eliminations for one knockout round.
 *
 * @param scores round scores of every player competing this round (the active players)
 * @param cumulative total score across the game, used to break a tied sudden death
 * @param isSuddenDeath whether this round was itself a sudden-death round
 */
export function resolveKnockoutRound(
  scores: readonly Scored[],
  cumulative: Readonly<Record<string, number>>,
  isSuddenDeath: boolean,
): KnockoutDecision {
  const ids = scores.map((s) => s.playerId);
  if (scores.length === 0) return { eliminated: [], suddenDeath: [], winners: [], note: null };
  if (scores.length === 1) return { eliminated: [], suddenDeath: [], winners: ids, note: null };

  const cut = computeCut(scores);
  if (!cut.wipeOut) {
    return finish([...cut.below, ...cut.atCutoff], ids, null);
  }

  // The cut would eliminate everyone. Players strictly below the tied group still go.
  const eliminated = [...cut.below];
  const tied = cut.atCutoff;

  if (!isSuddenDeath) {
    return { eliminated, suddenDeath: tied, winners: null, note: 'Tied at the bottom: sudden death!' };
  }

  // Sudden death tied again: total score across the game decides.
  const byTotal = tied.map((playerId) => ({ playerId, score: cumulative[playerId] ?? 0 }));
  const totalCut = computeCut(byTotal);
  if (!totalCut.wipeOut) {
    return finish(
      [...eliminated, ...totalCut.below, ...totalCut.atCutoff],
      ids,
      'Sudden death tied again: decided on total score',
    );
  }
  const coWinners = totalCut.atCutoff;
  return {
    eliminated: [...eliminated, ...totalCut.below],
    suddenDeath: [],
    winners: coWinners,
    note: coWinners.length > 1 ? 'Dead heat on every count: co-winners!' : 'Decided on total score',
  };
}
