import type { JudgingModeId, ResultEntry, Song } from '../types';
import { averageRating, histogramOf, rankDescending } from './scoring';

export interface JudgingInput {
  participants: readonly { id: string; name: string }[];
  submissions: Readonly<Record<string, Song>>;
  /** ratings[submitterId][raterId] = 1..5 */
  ratings: Readonly<Record<string, Readonly<Record<string, number>>>>;
}

/**
 * A judging mode turns submissions + votes into per-player round scores.
 * Future modes (head-to-head, guess-who, judge rotation) implement the same interface.
 */
export interface JudgingMode {
  id: JudgingModeId;
  /** Whether a given player may judge a given entry. */
  canJudge(raterId: string, authorId: string): boolean;
  scoreRound(input: JudgingInput): ResultEntry[];
}

export const ratingJudging: JudgingMode = {
  id: 'rating',
  canJudge: (raterId, authorId) => raterId !== authorId,
  scoreRound({ participants, submissions, ratings }) {
    const entries: ResultEntry[] = participants.map(({ id, name }) => {
      const song = submissions[id] ?? null;
      const received = song
        ? Object.entries(ratings[id] ?? {})
            .filter(([raterId]) => raterId !== id)
            .map(([, value]) => value)
        : [];
      return {
        playerId: id,
        name,
        submitted: song !== null,
        song,
        score: song ? averageRating(received) : 0,
        ratingCount: received.length,
        histogram: histogramOf(received),
      };
    });
    // Non-submitters always rank below submitters with the same score.
    return rankDescending(entries).sort((a, b) => b.score - a.score || Number(b.submitted) - Number(a.submitted));
  },
};

export const JUDGING_MODES = { rating: ratingJudging } as const;
