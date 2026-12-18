/** Change the product name here and only here. */
export const APP_NAME = 'Aux Arena';

export const VIBES = ['hype', 'love', 'sad', 'anger', 'throwbacks', 'chill', 'gym', 'unhinged'] as const;
export type Vibe = (typeof VIBES)[number];

export const VIBE_LABELS: Record<Vibe, { label: string; subtitle: string }> = {
  hype: { label: 'Hype / DJ', subtitle: 'Bangers, drops, party savers' },
  love: { label: 'Love', subtitle: 'Crushes, slow dances, mixtapes' },
  sad: { label: 'Sad', subtitle: '3am feelings, rainy windows' },
  anger: { label: 'Anger', subtitle: 'Petty, loud, done with it' },
  throwbacks: { label: 'Throwbacks', subtitle: 'Nostalgia on demand' },
  chill: { label: 'Chill', subtitle: 'Sunsets, lo-fi, slow Sundays' },
  gym: { label: 'Gym', subtitle: 'PRs, sprints, last reps' },
  unhinged: { label: 'Unhinged', subtitle: 'Chaos with a soundtrack' },
};

export const ROUND_OPTIONS = [3, 5, 8, 10] as const;
export type RoundCount = (typeof ROUND_OPTIONS)[number];

export const CLIP_OPTIONS = [15, 20, 30] as const;
export type ClipLength = (typeof CLIP_OPTIONS)[number];

export const MAX_PLAYERS = 12;
export const MIN_PLAYERS = 3;
export const MAX_NAME_LENGTH = 20;
export const MAX_PROMPT_SKIPS = 2;

/** Phase durations in milliseconds (scaled by the server's timeScale). */
export const DURATIONS = {
  prompt: 15_000,
  pick: 60_000,
  results: 10_000,
  /** Grace added after each clip. */
  listenGrace: 4_000,
  /** Lead time before a clip starts so every client can buffer. */
  listenLead: 1_500,
  /** Minimum listen time before a song may advance early. */
  listenMin: 8_000,
  /** Time a disconnected player has to come back. */
  reconnectGrace: 90_000,
  /** Picks stay open this long for a player who dropped after everyone else picked. */
  pickReconnectGrace: 15000,
  /** Public rooms: countdown before a lobby with enough people starts on its own. */
  publicAutoStart: 30_000,
  /** Public rooms: time on the game-over screen before the next game's lobby opens. */
  publicNextGame: 25_000,
} as const;

/** Room code alphabet without ambiguous characters (no I, L, O, 0, 1). */
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const ROOM_CODE_LENGTH = 4;

/** Live reactions players can throw while a clip plays (sent by index). */
export const REACTIONS = ['🔥', '🕺', '😍', '😭', '💀', '🤢'] as const;
/** At most this many reactions per player per window. */
export const REACTION_BURST = 8;
export const REACTION_WINDOW_MS = 3_000;

/** Public rooms auto-start once this many connected (human) players are in the lobby; bots fill the rest. */
export const PUBLIC_MIN_HUMANS = 2;
