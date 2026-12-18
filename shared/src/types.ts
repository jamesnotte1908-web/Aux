import type { ClipLength, RoundCount, Vibe } from './constants';

export type GameMode = 'classic' | 'knockout';
export type VibeMode = 'custom' | 'everything' | 'random';

/**
 * Pluggable concepts. Only one implementation of each exists in the MVP, but the
 * round engine branches on these so new modes slot in without rewiring.
 */
export type JudgingModeId = 'rating';
export type SubmissionTypeId = 'youtube';

export interface Settings {
  vibeMode: VibeMode;
  /** Only meaningful when vibeMode === 'custom'. */
  vibes: Vibe[];
  mode: GameMode;
  rounds: RoundCount;
  clipLength: ClipLength;
  judgingMode: JudgingModeId;
  submissionType: SubmissionTypeId;
}

export const DEFAULT_SETTINGS: Settings = {
  vibeMode: 'everything',
  vibes: [],
  mode: 'knockout',
  rounds: 5,
  clipLength: 20,
  judgingMode: 'rating',
  submissionType: 'youtube',
};

/** Settings for rooms created by Quick play: everyone plays every round. */
export const QUICK_PLAY_SETTINGS: Settings = { ...DEFAULT_SETTINGS, mode: 'classic', rounds: 5 };

export interface Prompt {
  id: string;
  text: string;
  vibes: Vibe[];
}

export interface Song {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
  startSec: number;
  endSec: number;
}

export interface SearchResult {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
  durationSec?: number;
}

export type Phase = 'lobby' | 'prompt' | 'pick' | 'listen' | 'results' | 'gameover';

export type PlayerStatus = 'active' | 'eliminated' | 'left';

export interface PublicPlayer {
  id: string;
  name: string;
  isHost: boolean;
  isBot: boolean;
  connected: boolean;
  status: PlayerStatus;
  totalScore: number;
  /** Number of kick votes currently against this player. */
  kickVotes: number;
}

export interface ResultEntry {
  playerId: string;
  name: string;
  submitted: boolean;
  song: Song | null;
  score: number;
  ratingCount: number;
  /** counts for ratings 1..5 (index 0 = rating 1) */
  histogram: [number, number, number, number, number];
}

export interface RoundOutcome {
  /** Entries sorted best first. */
  entries: ResultEntry[];
  roundWinners: string[];
  eliminated: string[];
  /** Players that go to sudden death next round, if any. */
  suddenDeath: string[];
  /** Set when the game ends after this round. */
  gameWinners: string[] | null;
  /** Short explanation shown in results, e.g. "Tie broken on total score". */
  note: string | null;
}

export interface Standing {
  playerId: string;
  name: string;
  totalScore: number;
  status: PlayerStatus;
  /** Round number in which the player was eliminated (knockout). */
  eliminatedInRound: number | null;
  place: number;
}

export interface ListenView {
  index: number;
  total: number;
  song: Song;
  startsAt: number;
  endsAt: number;
  isYours: boolean;
  canRate: boolean;
  yourRating: number | null;
  ratedCount: number;
  raterCount: number;
}

export interface RoundView {
  number: number;
  totalRounds: number | null;
  prompt: { text: string; vibe: Vibe };
  isSuddenDeath: boolean;
  participants: string[];
  youAreParticipant: boolean;
  skipVotes: number;
  skipNeeded: number;
  youVotedSkip: boolean;
  skipsLeft: number;
  submittedCount: number;
  yourSubmission: Song | null;
  listen: ListenView | null;
  outcome: RoundOutcome | null;
}

export interface ClientState {
  code: string;
  you: string;
  appName: string;
  settings: Settings;
  phase: Phase;
  phaseEndsAt: number | null;
  serverNow: number;
  players: PublicPlayer[];
  hostId: string;
  /** Open to randoms through Quick play. */
  isPublic: boolean;
  devTools: boolean;
  minPlayers: number;
  maxPlayers: number;
  round: RoundView | null;
  youVotedKick: string[];
  standings: Standing[] | null;
  winners: string[] | null;
  /** Phase lengths in ms as the server runs them (lets the client draw accurate countdown rings). */
  timing: { prompt: number; pick: number; results: number; listenLead: number; listenGrace: number; clip: number };
}

export type Ack<T = Record<string, never>> = ({ ok: true } & T) | { ok: false; error: string; reason?: string };
