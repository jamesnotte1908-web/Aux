/** Round to 2 decimals, stable for values like 3.675. */
export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Average of 1-5 ratings rounded to 2 decimals. No ratings scores 0. */
export function averageRating(ratings: readonly number[]): number {
  if (ratings.length === 0) return 0;
  const sum = ratings.reduce((acc, r) => acc + r, 0);
  return round2(sum / ratings.length);
}

export interface Scored {
  playerId: string;
  score: number;
}

/** Sort best first; equal scores keep a stable order by playerId for determinism. */
export function rankDescending<T extends Scored>(items: readonly T[]): T[] {
  return items.slice().sort((a, b) => b.score - a.score || a.playerId.localeCompare(b.playerId));
}

/** All players that share the top score. Empty input returns []. */
export function topScorers(items: readonly Scored[]): string[] {
  if (items.length === 0) return [];
  const best = Math.max(...items.map((i) => i.score));
  return items.filter((i) => i.score === best).map((i) => i.playerId);
}

export function histogramOf(ratings: readonly number[]): [number, number, number, number, number] {
  const h: [number, number, number, number, number] = [0, 0, 0, 0, 0];
  for (const r of ratings) {
    if (r >= 1 && r <= 5) h[r - 1] += 1;
  }
  return h;
}
