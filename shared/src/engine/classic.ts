import { round2, topScorers } from './scoring';

/** Add a round's scores to running totals (pure). */
export function addRoundToTotals(
  totals: Readonly<Record<string, number>>,
  roundScores: Readonly<Record<string, number>>,
): Record<string, number> {
  const next: Record<string, number> = { ...totals };
  for (const [id, score] of Object.entries(roundScores)) {
    next[id] = round2((next[id] ?? 0) + score);
  }
  return next;
}

/** Highest total wins; equal totals share the win. */
export function classicWinners(totals: Readonly<Record<string, number>>): string[] {
  return topScorers(Object.entries(totals).map(([playerId, score]) => ({ playerId, score })));
}

export function isClassicOver(roundNumber: number, totalRounds: number): boolean {
  return roundNumber >= totalRounds;
}
