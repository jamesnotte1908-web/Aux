import { randomName } from '@shared/engine/names';
import {
  APP_NAME,
  DURATIONS,
  JUDGING_MODES,
  MAX_PLAYERS,
  MAX_PROMPT_SKIPS,
  MIN_PLAYERS,
  PUBLIC_MIN_HUMANS,
  REACTIONS,
  REACTION_BURST,
  REACTION_WINDOW_MS,
  SUBMISSION_TYPES,
  computeStandings,
  resolveRound,
  selectPrompt,
  shuffle,
  topScorers,
  uniqueName,
  type ClientState,
  type ListenView,
  type Phase,
  type PlayerStatus,
  type Prompt,
  type PublicPlayer,
  type RoundOutcome,
  type RoundView,
  type Settings,
  type Song,
  type Standing,
  type Vibe,
  type Rng,
} from '@shared/index';
import { PROMPTS } from '@shared/prompts';

export interface Player {
  id: string;
  name: string;
  isBot: boolean;
  connected: boolean;
  status: PlayerStatus;
  totalScore: number;
  eliminatedInRound: number | null;
  joinedAt: number;
  disconnectTimer: NodeJS.Timeout | null;
}

interface RoundState {
  number: number;
  prompt: Prompt;
  vibe: Vibe;
  skipVotes: Set<string>;
  skipsUsed: number;
  participants: string[];
  isSuddenDeath: boolean;
  submissions: Map<string, Song>;
  order: string[];
  listenIndex: number;
  listenStartsAt: number;
  listenEndsAt: number;
  /** ratings[submitterId][raterId] */
  ratings: Map<string, Map<string, number>>;
  outcome: RoundOutcome | null;
}

export interface RoomDeps {
  timeScale: number;
  devTools: boolean;
  rng?: Rng;
  now?: () => number;
  /** Called (coalesced) after every state change. */
  onChange: (room: Room) => void;
  /** Called when a player is removed by kick so the socket layer can disconnect them. */
  onKick?: (room: Room, playerId: string) => void;
  /** Called after each phase transition; dev bots hook in here. */
  onPhase?: (room: Room) => void;
  /** Called when a player throws a live reaction during a clip. */
  onReaction?: (room: Room, fromId: string, reaction: number) => void;
}

export type Result = string | null; // error message or null on success

export class Room {
  readonly code: string;
  settings: Settings;
  readonly players = new Map<string, Player>();
  hostId: string;
  phase: Phase = 'lobby';
  phaseEndsAt: number | null = null;
  round: RoundState | null = null;
  roundNumber = 0;
  usedPromptIds = new Set<string>();
  kickVotes = new Map<string, Set<string>>();
  banned = new Set<string>();
  winners: string[] | null = null;
  standings: Standing[] | null = null;
  startedWith = 0;
  pendingSuddenDeath: string[] = [];
  lastActivity: number;
  emptySince: number | null = null;
  /** Open to randoms (Quick play): auto-starts, rolls into the next game, no instant host kicks. */
  isPublic = false;
  private timer: NodeJS.Timeout | null = null;
  private earlyTimer: NodeJS.Timeout | null = null;
  private changeQueued = false;
  private reactionLog = new Map<string, number[]>();
  private readonly rng: Rng;
  private readonly now: () => number;

  constructor(
    code: string,
    host: { id: string; name: string },
    settings: Settings,
    readonly deps: RoomDeps,
  ) {
    this.code = code;
    this.settings = settings;
    this.rng = deps.rng ?? Math.random;
    this.now = deps.now ?? Date.now;
    this.lastActivity = this.now();
    this.hostId = host.id;
    this.addPlayer(host.id, host.name, false);
  }

  // ---------------------------------------------------------------- helpers

  private ms(base: number): number {
    return Math.max(1, Math.round(base * this.deps.timeScale));
  }

  get minPlayers(): number {
    return this.deps.devTools ? 1 : MIN_PLAYERS;
  }

  /** Players still in the game (not left). */
  present(): Player[] {
    return [...this.players.values()].filter((p) => p.status !== 'left');
  }

  connectedPresent(): Player[] {
    return this.present().filter((p) => p.connected);
  }

  isInGame(): boolean {
    return this.phase !== 'lobby' && this.phase !== 'gameover';
  }

  touch(): void {
    this.lastActivity = this.now();
  }

  changed(): void {
    this.touch();
    if (this.changeQueued) return;
    this.changeQueued = true;
    queueMicrotask(() => {
      this.changeQueued = false;
      this.deps.onChange(this);
    });
  }

  private setTimer(ms: number, fn: () => void): void {
    this.clearTimers();
    this.timer = setTimeout(fn, ms);
  }

  clearTimers(): void {
    if (this.timer) clearTimeout(this.timer);
    if (this.earlyTimer) clearTimeout(this.earlyTimer);
    this.timer = null;
    this.earlyTimer = null;
  }

  destroy(): void {
    this.clearTimers();
    for (const p of this.players.values()) if (p.disconnectTimer) clearTimeout(p.disconnectTimer);
  }

  private enterPhase(phase: Phase, durationMs: number | null, next: (() => void) | null): void {
    this.phase = phase;
    this.phaseEndsAt = durationMs === null ? null : this.now() + durationMs;
    if (durationMs !== null && next) this.setTimer(durationMs, next);
    else this.clearTimers();
    this.changed();
    this.deps.onPhase?.(this);
  }

  // ---------------------------------------------------------------- membership

  addPlayer(id: string, desiredName: string, isBot: boolean): Player {
    const name = uniqueName(desiredName, [...this.players.values()].map((p) => p.name));
    const player: Player = {
      id,
      name,
      isBot,
      connected: true,
      status: 'active',
      totalScore: 0,
      eliminatedInRound: null,
      joinedAt: this.now(),
      disconnectTimer: null,
    };
    this.players.set(id, player);
    const host = this.players.get(this.hostId);
    if (!isBot && (!host || host.status === 'left' || host.isBot)) this.hostId = id;
    this.emptySince = null;
    this.changed();
    this.checkAutoStart();
    return player;
  }

  /** Join a new player or re-attach a returning one. */
  join(playerId: string, name: string | null): { error: string; reason?: string } | { player: Player; rejoined: boolean } {
    if (this.banned.has(playerId)) return { error: 'You were removed from this room' };
    const existing = this.players.get(playerId);
    if (existing) {
      this.reconnect(existing);
      return { player: existing, rejoined: true };
    }
    if (this.isInGame()) return { error: 'This game has already started. Ask the host to play again.' };
    if (this.present().length >= MAX_PLAYERS) return { error: `This room is full (max ${MAX_PLAYERS} players)` };
    if (!name) return { error: 'Pick a name to join', reason: 'name_required' };
    const player = this.addPlayer(playerId, name, false);
    return { player, rejoined: false };
  }

  private reconnect(p: Player): void {
    if (p.disconnectTimer) clearTimeout(p.disconnectTimer);
    p.disconnectTimer = null;
    p.connected = true;
    if (p.status === 'left') {
      // Came back after the grace period: watch and rate as a spectator.
      p.status = this.settings.mode === 'knockout' && this.isInGame() ? 'eliminated' : 'active';
      if (p.status === 'eliminated' && p.eliminatedInRound === null) p.eliminatedInRound = this.roundNumber;
      if (!this.players.has(this.hostId) || this.players.get(this.hostId)!.status === 'left') this.hostId = p.id;
    }
    this.emptySince = null;
    this.changed();
    this.checkAutoStart();
  }

  disconnect(playerId: string): void {
    const p = this.players.get(playerId);
    if (!p || p.isBot) return;
    p.connected = false;
    if (p.disconnectTimer) clearTimeout(p.disconnectTimer);
    // Mid-game a dropped player keeps their seat until the game ends (closing the tab, a reload or a
    // locked phone must not cost them their place). In the lobby the seat frees up after the grace.
    const expire = () => {
      p.disconnectTimer = null;
      if (p.connected || !this.players.has(playerId)) return;
      if (this.isInGame()) p.disconnectTimer = setTimeout(expire, DURATIONS.reconnectGrace);
      else this.removePlayer(playerId);
    };
    p.disconnectTimer = setTimeout(expire, DURATIONS.reconnectGrace);
    if (this.connectedPresent().filter((x) => !x.isBot).length === 0) this.emptySince = this.now();
    // Don't leave the room without working host controls while the host's phone is asleep.
    if (this.hostId === playerId) {
      const next = this.connectedPresent().find((x) => !x.isBot);
      if (next) this.hostId = next.id;
    }
    this.changed();
    this.checkAutoStart();
    // A refresh must not cost the player their pick: picks close early only after a short grace.
    this.checkAllSubmitted();
    this.checkSkip();
    this.checkEarlyAdvance();
  }

  /** Leave voluntarily, timeout, or kick. */
  removePlayer(playerId: string): void {
    const p = this.players.get(playerId);
    if (!p) return;
    if (p.disconnectTimer) clearTimeout(p.disconnectTimer);
    p.disconnectTimer = null;
    p.connected = false;
    this.kickVotes.delete(playerId);
    for (const voters of this.kickVotes.values()) voters.delete(playerId);

    if (this.phase === 'lobby' || this.phase === 'gameover') {
      this.players.delete(playerId);
    } else {
      p.status = 'left';
      this.round?.skipVotes.delete(playerId);
    }
    if (this.hostId === playerId) {
      const next = this.connectedPresent().find((x) => !x.isBot) ?? this.present().find((x) => !x.isBot);
      if (next) this.hostId = next.id;
    }
    if (this.present().filter((x) => !x.isBot).length === 0) this.emptySince = this.emptySince ?? this.now();
    this.changed();
    this.checkAutoStart();

    if (this.isInGame()) {
      const remaining = this.present().length;
      const humansLeft = this.present().filter((x) => !x.isBot).length;
      if (humansLeft === 0 || remaining < Math.min(2, this.startedWith)) {
        this.endGameEarly();
        return;
      }
      if (this.settings.mode === 'knockout') {
        const active = this.present().filter((x) => x.status === 'active');
        if (active.length === 1) {
          this.gameOver([active[0]!.id]);
          return;
        }
        if (active.length === 0) {
          this.endGameEarly();
          return;
        }
      }
      if (this.phase === 'pick') this.checkAllSubmitted();
      this.checkSkip();
      this.checkEarlyAdvance();
    }
  }

  voteKick(voterId: string, targetId: string): Result {
    if (voterId === targetId) return "You can't kick yourself";
    const target = this.players.get(targetId);
    if (!target || target.status === 'left') return 'Player not found';
    // In a public room nobody can kick alone: randoms vote.
    if (voterId === this.hostId && !this.isPublic) {
      this.kick(targetId);
      return null;
    }
    const voters = this.kickVotes.get(targetId) ?? new Set<string>();
    if (voters.has(voterId)) voters.delete(voterId);
    else voters.add(voterId);
    this.kickVotes.set(targetId, voters);
    const others = this.connectedPresent().filter((p) => p.id !== targetId && !p.isBot).length;
    if (voters.size > others / 2) this.kick(targetId);
    else this.changed();
    return null;
  }

  private kick(targetId: string): void {
    this.banned.add(targetId);
    this.deps.onKick?.(this, targetId);
    this.removePlayer(targetId);
  }

  /** Live reaction while a clip plays. Spam past the burst limit is dropped silently. */
  react(playerId: string, reaction: number): Result {
    if (this.phase !== 'listen') return null;
    if (!Number.isInteger(reaction) || reaction < 0 || reaction >= REACTIONS.length) return 'Unknown reaction';
    const p = this.players.get(playerId);
    if (!p || p.status === 'left') return null;
    const now = this.now();
    const recent = (this.reactionLog.get(playerId) ?? []).filter((t) => now - t < REACTION_WINDOW_MS);
    if (recent.length >= REACTION_BURST) return null;
    recent.push(now);
    this.reactionLog.set(playerId, recent);
    this.deps.onReaction?.(this, playerId, reaction);
    return null;
  }

  // ---------------------------------------------------------------- lobby

  updateSettings(playerId: string, settings: Settings): Result {
    if (playerId !== this.hostId) return 'Only the host can change settings';
    if (this.phase !== 'lobby') return 'Settings are locked once the game starts';
    this.settings = settings;
    this.changed();
    return null;
  }

  start(playerId: string): Result {
    if (playerId !== this.hostId) return 'Only the host can start the game';
    if (this.phase !== 'lobby') return 'The game has already started';
    const present = this.present();
    if (present.length < this.minPlayers) return `You need at least ${this.minPlayers} players to start`;
    for (const p of present) {
      p.status = 'active';
      p.totalScore = 0;
      p.eliminatedInRound = null;
    }
    this.kickVotes.clear();
    this.usedPromptIds.clear();
    this.roundNumber = 0;
    this.winners = null;
    this.standings = null;
    this.pendingSuddenDeath = [];
    this.startedWith = present.length;
    this.nextRound();
    return null;
  }

  playAgain(playerId: string): Result {
    if (playerId !== this.hostId) return 'Only the host can restart';
    if (this.phase !== 'gameover') return 'The game is still running';
    this.backToLobby();
    return null;
  }

  private backToLobby(): void {
    this.clearTimers();
    for (const [id, p] of this.players) {
      if (p.status === 'left') this.players.delete(id);
      else {
        p.status = 'active';
        p.totalScore = 0;
        p.eliminatedInRound = null;
      }
    }
    this.round = null;
    this.roundNumber = 0;
    this.winners = null;
    this.standings = null;
    this.pendingSuddenDeath = [];
    this.enterPhase('lobby', null, null);
    this.checkAutoStart();
  }

  /** Public rooms count down on their own once enough people are in, so nobody waits on an idle host. */
  checkAutoStart(): void {
    if (!this.isPublic || this.phase !== 'lobby') return;
    const humans = this.connectedPresent().filter((p) => !p.isBot).length;
    if (humans >= PUBLIC_MIN_HUMANS) {
      if (this.phaseEndsAt !== null) return;
      const ms = this.ms(DURATIONS.publicAutoStart);
      this.phaseEndsAt = this.now() + ms;
      this.setTimer(ms, () => this.autoStart());
      this.changed();
    } else if (this.phaseEndsAt !== null) {
      this.phaseEndsAt = null;
      this.clearTimers();
      this.changed();
    }
  }

  private autoStart(): void {
    if (this.phase !== 'lobby') return;
    let n = 0;
    while (this.present().length < this.minPlayers && this.present().length < MAX_PLAYERS) {
      n += 1;
      this.addPlayer(`bot-auto-${this.code}-${Date.now().toString(36)}-${n}`, randomName(), true);
    }
    this.phaseEndsAt = null;
    if (this.start(this.hostId) !== null) this.checkAutoStart();
  }

  // ---------------------------------------------------------------- rounds

  private competitors(): string[] {
    if (this.pendingSuddenDeath.length > 0) {
      return this.pendingSuddenDeath.filter((id) => this.players.get(id)?.status === 'active');
    }
    return this.present()
      .filter((p) => p.status === 'active')
      .map((p) => p.id);
  }

  private drawPrompt(): { prompt: Prompt; vibe: Vibe } {
    const sel = selectPrompt(PROMPTS, this.settings, this.usedPromptIds, this.rng);
    this.usedPromptIds.add(sel.prompt.id);
    return sel;
  }

  private nextRound(): void {
    const participants = this.competitors();
    if (participants.length === 0) {
      this.endGameEarly();
      return;
    }
    if (this.settings.mode === 'knockout' && participants.length === 1 && this.startedWith > 1) {
      this.gameOver(participants);
      return;
    }
    this.roundNumber += 1;
    const { prompt, vibe } = this.drawPrompt();
    this.round = {
      number: this.roundNumber,
      prompt,
      vibe,
      skipVotes: new Set(),
      skipsUsed: 0,
      participants,
      isSuddenDeath: this.pendingSuddenDeath.length > 0,
      submissions: new Map(),
      order: [],
      listenIndex: -1,
      listenStartsAt: 0,
      listenEndsAt: 0,
      ratings: new Map(),
      outcome: null,
    };
    this.pendingSuddenDeath = [];
    this.enterPhase('prompt', this.ms(DURATIONS.prompt), () => this.startPick());
  }

  skipNeeded(): number {
    // Bots never vote to skip, so only connected humans count.
    const voters = this.connectedPresent().filter((p) => !p.isBot).length;
    return Math.floor(Math.max(1, voters) / 2) + 1;
  }

  voteSkip(playerId: string): Result {
    const r = this.round;
    if (this.phase !== 'prompt' || !r) return 'You can only skip during the prompt';
    const p = this.players.get(playerId);
    if (!p || p.status === 'left') return 'Not in this game';
    if (r.skipsUsed >= MAX_PROMPT_SKIPS) return 'No skips left this round';
    if (r.skipVotes.has(playerId)) r.skipVotes.delete(playerId);
    else r.skipVotes.add(playerId);
    if (!this.checkSkip()) this.changed();
    return null;
  }

  /** Swap the prompt once enough connected humans voted. Re-run when people drop, since the bar lowers. */
  private checkSkip(): boolean {
    const r = this.round;
    if (this.phase !== 'prompt' || !r || r.skipsUsed >= MAX_PROMPT_SKIPS) return false;
    for (const id of r.skipVotes) {
      const p = this.players.get(id);
      if (!p || p.status === 'left' || !p.connected) r.skipVotes.delete(id);
    }
    if (r.skipVotes.size === 0 || r.skipVotes.size < this.skipNeeded()) return false;
    const { prompt, vibe } = this.drawPrompt();
    r.prompt = prompt;
    r.vibe = vibe;
    r.skipsUsed += 1;
    r.skipVotes.clear();
    this.enterPhase('prompt', this.ms(DURATIONS.prompt), () => this.startPick());
    return true;
  }

  private startPick(): void {
    this.enterPhase('pick', this.ms(DURATIONS.pick), () => this.startListen());
  }

  submit(playerId: string, raw: unknown): Result {
    const r = this.round;
    if (this.phase !== 'pick' || !r) return 'Picks are closed';
    if (!r.participants.includes(playerId)) return "You're spectating this round";
    const v = SUBMISSION_TYPES[this.settings.submissionType].validate(raw, { clipLength: this.settings.clipLength });
    if (!v.ok) return v.error;
    r.submissions.set(playerId, v.value);
    this.changed();
    this.checkAllSubmitted();
    return null;
  }

  private checkAllSubmitted(): void {
    const r = this.round;
    if (this.phase !== 'pick' || !r) return;
    const missing = r.participants.filter((id) => {
      const p = this.players.get(id);
      return p && p.status !== 'left' && !r.submissions.has(id);
    });
    if (r.submissions.size === 0) return;
    if (missing.length === 0) {
      this.startListen();
      return;
    }
    const connectedMissing = missing.filter((id) => this.players.get(id)?.connected);
    if (connectedMissing.length > 0) return;
    // Everyone still here has picked; only players who briefly dropped are missing.
    // Give them a short window to come back instead of closing picks on them instantly.
    const grace = this.ms(DURATIONS.pickReconnectGrace);
    if (this.phaseEndsAt !== null && this.phaseEndsAt - this.now() > grace) {
      this.phaseEndsAt = this.now() + grace;
      this.setTimer(grace, () => this.startListen());
      this.changed();
    }
  }

  private startListen(): void {
    const r = this.round;
    if (!r) return;
    r.order = shuffle([...r.submissions.keys()], this.rng);
    if (r.order.length === 0) {
      this.finishRound();
      return;
    }
    this.playSong(0);
  }

  private playSong(index: number): void {
    const r = this.round!;
    r.listenIndex = index;
    const clipMs = this.ms(this.settings.clipLength * 1000);
    const lead = this.ms(DURATIONS.listenLead);
    r.listenStartsAt = this.now() + lead;
    r.listenEndsAt = r.listenStartsAt + clipMs + this.ms(DURATIONS.listenGrace);
    this.enterPhase('listen', r.listenEndsAt - this.now(), () => this.advanceListen());
    this.earlyTimer = setTimeout(() => this.checkEarlyAdvance(), lead + this.ms(DURATIONS.listenMin) + 5);
  }

  private advanceListen(): void {
    const r = this.round!;
    if (r.listenIndex + 1 < r.order.length) this.playSong(r.listenIndex + 1);
    else this.finishRound();
  }

  /** Players allowed to rate the current song. */
  eligibleRaters(authorId: string): Player[] {
    const judging = JUDGING_MODES[this.settings.judgingMode];
    return this.present().filter((p) => p.connected && judging.canJudge(p.id, authorId));
  }

  rate(playerId: string, index: number, value: number): Result {
    const r = this.round;
    if (this.phase !== 'listen' || !r) return 'Rating is closed';
    if (index !== r.listenIndex) return 'That song is over';
    if (!Number.isInteger(value) || value < 1 || value > 5) return 'Ratings go from 1 to 5';
    const authorId = r.order[index]!;
    const p = this.players.get(playerId);
    if (!p || p.status === 'left') return 'Not in this game';
    if (!JUDGING_MODES[this.settings.judgingMode].canJudge(playerId, authorId)) return "You can't rate your own song";
    const map = r.ratings.get(authorId) ?? new Map<string, number>();
    map.set(playerId, value);
    r.ratings.set(authorId, map);
    this.changed();
    this.checkEarlyAdvance();
    return null;
  }

  private checkEarlyAdvance(): void {
    const r = this.round;
    if (this.phase !== 'listen' || !r || r.listenIndex < 0) return;
    if (this.now() < r.listenStartsAt + this.ms(DURATIONS.listenMin)) return;
    const authorId = r.order[r.listenIndex]!;
    const rated = r.ratings.get(authorId) ?? new Map<string, number>();
    const allRated = this.eligibleRaters(authorId).every((p) => rated.has(p.id));
    if (allRated) this.advanceListen();
  }

  private finishRound(): void {
    const r = this.round!;
    const judging = JUDGING_MODES[this.settings.judgingMode];
    const ratings: Record<string, Record<string, number>> = {};
    for (const [author, m] of r.ratings) ratings[author] = Object.fromEntries(m);
    const allEntries = judging.scoreRound({
      participants: r.participants.map((id) => ({ id, name: this.players.get(id)?.name ?? 'Player' })),
      submissions: Object.fromEntries(r.submissions),
      ratings,
    });
    // Players who left still have their entry shown, but no longer compete.
    const competing = allEntries.filter((e) => this.players.get(e.playerId)?.status === 'active');
    const totalsBefore = Object.fromEntries(this.present().map((p) => [p.id, p.totalScore]));
    const { outcome, totalsAfter } = resolveRound({
      mode: this.settings.mode,
      roundNumber: r.number,
      totalRounds: this.settings.rounds,
      entries: competing,
      totalsBefore,
      isSuddenDeath: r.isSuddenDeath,
    });
    for (const e of allEntries) {
      const p = this.players.get(e.playerId);
      if (p && !(e.playerId in totalsAfter)) p.totalScore = Math.round((p.totalScore + e.score) * 100) / 100;
    }
    for (const [id, total] of Object.entries(totalsAfter)) {
      const p = this.players.get(id);
      if (p) p.totalScore = total;
    }
    for (const id of outcome.eliminated) {
      const p = this.players.get(id);
      if (p) {
        p.status = 'eliminated';
        p.eliminatedInRound = r.number;
      }
    }
    const gameWinners = outcome.gameWinners;
    r.outcome = { ...outcome, entries: allEntries, roundWinners: topScorers(allEntries.filter((e) => e.submitted)), gameWinners };
    this.pendingSuddenDeath = outcome.suddenDeath;
    this.enterPhase('results', this.ms(DURATIONS.results), () => {
      if (gameWinners) this.gameOver(gameWinners);
      else this.nextRound();
    });
  }

  private gameOver(winners: string[]): void {
    this.winners = winners;
    this.standings = computeStandings(
      [...this.players.values()].map((p) => ({
        playerId: p.id,
        name: p.name,
        totalScore: p.totalScore,
        status: p.status,
        eliminatedInRound: p.eliminatedInRound,
      })),
      winners,
      this.settings.mode,
    );
    if (this.isPublic) this.enterPhase('gameover', this.ms(DURATIONS.publicNextGame), () => this.backToLobby());
    else this.enterPhase('gameover', null, null);
  }

  /** Not enough players left: end with current standings. */
  endGameEarly(): void {
    const candidates = this.present().filter((p) => this.settings.mode === 'classic' || p.status === 'active');
    const pool = candidates.length > 0 ? candidates : this.present();
    const winners = topScorers(pool.map((p) => ({ playerId: p.id, score: p.totalScore })));
    this.gameOver(winners);
  }

  // ---------------------------------------------------------------- snapshots

  publicPlayers(): PublicPlayer[] {
    return [...this.players.values()]
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .map((p) => ({
        id: p.id,
        name: p.name,
        isHost: p.id === this.hostId,
        isBot: p.isBot,
        connected: p.connected,
        status: p.status,
        totalScore: p.totalScore,
        kickVotes: this.kickVotes.get(p.id)?.size ?? 0,
      }));
  }

  private listenView(viewerId: string): ListenView | null {
    const r = this.round;
    if (this.phase !== 'listen' || !r || r.listenIndex < 0) return null;
    const authorId = r.order[r.listenIndex]!;
    const song = r.submissions.get(authorId)!;
    const rated = r.ratings.get(authorId);
    const viewer = this.players.get(viewerId);
    const canRate =
      !!viewer && viewer.status !== 'left' && JUDGING_MODES[this.settings.judgingMode].canJudge(viewerId, authorId);
    return {
      index: r.listenIndex,
      total: r.order.length,
      song,
      startsAt: r.listenStartsAt,
      endsAt: r.listenEndsAt,
      isYours: authorId === viewerId,
      canRate,
      yourRating: rated?.get(viewerId) ?? null,
      ratedCount: rated?.size ?? 0,
      raterCount: this.eligibleRaters(authorId).length,
    };
  }

  private roundView(viewerId: string): RoundView | null {
    const r = this.round;
    if (!r || this.phase === 'lobby') return null;
    const revealed = this.phase === 'results' || this.phase === 'gameover';
    return {
      number: r.number,
      totalRounds: this.settings.mode === 'classic' ? this.settings.rounds : null,
      prompt: { text: r.prompt.text, vibe: r.vibe },
      isSuddenDeath: r.isSuddenDeath,
      participants: r.participants,
      youAreParticipant: r.participants.includes(viewerId),
      skipVotes: r.skipVotes.size,
      skipNeeded: this.skipNeeded(),
      youVotedSkip: r.skipVotes.has(viewerId),
      skipsLeft: MAX_PROMPT_SKIPS - r.skipsUsed,
      submittedCount: r.submissions.size,
      yourSubmission: r.submissions.get(viewerId) ?? null,
      listen: this.listenView(viewerId),
      // Authorship is only revealed once the round is over.
      outcome: revealed ? r.outcome : null,
    };
  }

  snapshotFor(viewerId: string): ClientState {
    const youVotedKick: string[] = [];
    for (const [target, voters] of this.kickVotes) if (voters.has(viewerId)) youVotedKick.push(target);
    return {
      code: this.code,
      you: viewerId,
      appName: APP_NAME,
      settings: this.settings,
      phase: this.phase,
      phaseEndsAt: this.phaseEndsAt,
      serverNow: this.now(),
      players: this.publicPlayers(),
      hostId: this.hostId,
      isPublic: this.isPublic,
      devTools: this.deps.devTools,
      minPlayers: this.minPlayers,
      maxPlayers: MAX_PLAYERS,
      round: this.roundView(viewerId),
      youVotedKick,
      standings: this.phase === 'gameover' ? this.standings : null,
      winners: this.phase === 'gameover' ? this.winners : null,
      timing: {
        prompt: this.ms(DURATIONS.prompt),
        pick: this.ms(DURATIONS.pick),
        results: this.ms(DURATIONS.results),
        listenLead: this.ms(DURATIONS.listenLead),
        listenGrace: this.ms(DURATIONS.listenGrace),
        clip: this.ms(this.settings.clipLength * 1000),
      },
    };
  }

  // ---------------------------------------------------------------- dev / bots

  /** Exposed for the bot driver. */
  currentListen(): { index: number; authorId: string; startsAt: number } | null {
    const r = this.round;
    if (this.phase !== 'listen' || !r || r.listenIndex < 0) return null;
    return { index: r.listenIndex, authorId: r.order[r.listenIndex]!, startsAt: r.listenStartsAt };
  }

  roundParticipants(): string[] {
    return this.round?.participants ?? [];
  }

  scaled(ms: number): number {
    return this.ms(ms);
  }
}
