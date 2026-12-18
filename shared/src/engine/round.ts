import type { GameMode, PlayerStatus, ResultEntry, RoundOutcome, Standing } from '../types';
import { addRoundToTotals, classicWinners, isClassicOver } from './classic';
import { resolveKnockoutRound } from './knockout';
import { topScorers } from './scoring';

export interface ResolveRoundInput {
  mode: GameMode;
  roundNumber: number;
  totalRounds: number;
  /** Sorted entries for this round's competitors. */
  entries: ResultEntry[];
  /** Totals BEFORE this round (every player that has scored this game). */
  totalsBefore: Readonly<Record<string, number>>;
  isSuddenDeath: boolean;
}

export interface ResolveRoundOutput {
  outcome: RoundOutcome;
  totalsAfter: Record<string, number>;
}

/** Pure end-of-round step: scores -> totals -> eliminations/winners. */
export function resolveRound(input: ResolveRoundInput): ResolveRoundOutput {
  const roundScores = Object.fromEntries(input.entries.map((e) => [e.playerId, e.score]));
  const totalsAfter = addRoundToTotals(input.totalsBefore, roundScores);
  const roundWinners = topScorers(input.entries.filter((e) => e.submitted));

  if (input.mode === 'classic') {
    const over = isClassicOver(input.roundNumber, input.totalRounds);
    return {
      totalsAfter,
      outcome: {
        entries: input.entries,
        roundWinners,
        eliminated: [],
        suddenDeath: [],
        gameWinners: over ? classicWinners(totalsAfter) : null,
        note: null,
      },
    };
  }

  const decision = resolveKnockoutRound(
    input.entries.map((e) => ({ playerId: e.playerId, score: e.score })),
    totalsAfter,
    input.isSuddenDeath,
  );
  return {
    totalsAfter,
    outcome: {
      entries: input.entries,
      roundWinners,
      eliminated: decision.eliminated,
      suddenDeath: decision.suddenDeath,
      gameWinners: decision.winners,
      note: decision.note,
    },
  };
}

export interface StandingInput {
  playerId: string;
  name: string;
  totalScore: number;
  status: PlayerStatus;
  eliminatedInRound: number | null;
}

/**
 * Final standings. Winners first; in knockout, later elimination ranks higher;
 * ties on total share a place.
 */
export function computeStandings(
  players: readonly StandingInput[],
  winners: readonly string[],
  mode: GameMode,
): Standing[] {
  const key = (p: StandingInput): [number, number, number] => [
    winners.includes(p.playerId) ? 1 : 0,
    mode === 'knockout' ? (p.status === 'active' ? 1000 : (p.eliminatedInRound ?? 0)) : 0,
    p.totalScore,
  ];
  const sorted = players.slice().sort((a, b) => {
    const ka = key(a);
    const kb = key(b);
    return kb[0] - ka[0] || kb[1] - ka[1] || kb[2] - ka[2] || a.name.localeCompare(b.name);
  });
  const out: Standing[] = [];
  sorted.forEach((p, i) => {
    const prev = out[i - 1];
    const prevInput = sorted[i - 1];
    const same = prev && prevInput && key(prevInput).join() === key(p).join();
    out.push({ ...p, place: same ? prev.place : i + 1 });
  });
  return out;
}
