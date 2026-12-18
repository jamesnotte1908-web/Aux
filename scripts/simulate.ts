/**
 * Headless end-to-end simulation: starts the real server in-process (timers sped up),
 * connects 6 socket.io clients that behave like players, and plays a full Knockout
 * game and a full Classic game. Exits non-zero if anything is off.
 *
 *   npm run simulate
 */
import { randomUUID } from 'node:crypto';
import { io as connect, type Socket } from 'socket.io-client';
import { createApp } from '../server/src/app';
import { loadConfig } from '../server/src/config';
import { DEFAULT_SETTINGS, type Ack, type ClientState, type Settings } from '../shared/src/index';

const TIME_SCALE = 0.02;
const VIDEO_IDS = ['dQw4w9WgXcQ', 'fJ9rUzIMcZQ', 'OPf0YbXqDm0', 'hTWKbfoikeg', 'y6Sxv-sUYtM', '4NRXx6U8ABQ'];

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

function emit<T = Record<string, unknown>>(socket: Socket, event: string, payload?: unknown): Promise<Ack<T>> {
  return new Promise((resolve) => socket.emit(event, payload ?? {}, (res: Ack<T>) => resolve(res)));
}

class SimPlayer {
  socket: Socket;
  state: ClientState | null = null;
  readonly id = randomUUID();
  phasesSeen = new Set<string>();
  private acted = new Set<string>();
  ratingsGiven = 0;

  constructor(
    readonly url: string,
    readonly name: string,
    readonly opts: { skipper?: boolean } = {},
  ) {
    this.socket = this.open();
  }

  open(): Socket {
    const s = connect(this.url, { transports: ['websocket'], forceNew: true, reconnection: false });
    s.on('room:state', (st: ClientState) => this.onState(st));
    return s;
  }

  async reconnect(): Promise<void> {
    this.socket.disconnect();
    await new Promise((r) => setTimeout(r, 30));
    this.socket = this.open();
    await new Promise<void>((r) => this.socket.on('connect', () => r()));
    const res = await emit(this.socket, 'room:join', { code: this.state!.code, playerId: this.id });
    assert(res.ok, `rejoin failed: ${!res.ok && res.error}`);
  }

  private onState(st: ClientState) {
    this.state = st;
    this.phasesSeen.add(st.phase);
    const r = st.round;
    if (!r) return;
    const key = (k: string) => `${r.number}:${k}`;

    if (st.phase === 'prompt' && this.opts.skipper && !r.youVotedSkip && !this.acted.has(key('skip'))) {
      this.acted.add(key('skip'));
      void emit(this.socket, 'prompt:skip');
    }
    if (st.phase === 'pick' && r.youAreParticipant && !r.yourSubmission && !this.acted.has(key('pick'))) {
      this.acted.add(key('pick'));
      const start = 10 + Math.floor(Math.random() * 60);
      const videoId = VIDEO_IDS[Math.floor(Math.random() * VIDEO_IDS.length)]!;
      const sock = this.socket;
      setTimeout(() => {
        // Reconnected in the meantime: let the next state from the new socket submit instead.
        if (sock !== this.socket) {
          this.acted.delete(key('pick'));
          return;
        }
        void emit(sock, 'song:submit', {
          videoId,
          title: `Song for ${this.name}`,
          channel: 'Sim',
          startSec: start,
          endSec: start + st.settings.clipLength,
        }).then((res) => assert(res.ok || st.phase !== 'pick', `submit failed: ${!res.ok && res.error}`));
      }, Math.random() * 300);
    }
    if (st.phase === 'listen' && r.listen) {
      const l = r.listen;
      // Never send authorship before results.
      assert(!('authorId' in l), 'listen view leaked authorship');
      assert(r.outcome === null, 'outcome leaked before results');
      if (l.canRate && l.yourRating === null && !this.acted.has(key(`rate${l.index}`))) {
        this.acted.add(key(`rate${l.index}`));
        // Biased ratings make ties rarer but still possible.
        const value = 1 + Math.floor(Math.random() * 5);
        setTimeout(() => {
          void emit(this.socket, 'rating:set', { index: l.index, value }).then((res) => {
            if (res.ok) this.ratingsGiven += 1;
          });
        }, Math.random() * 100);
      }
      if (l.isYours) assert(!l.canRate, 'author can rate own song');
    }
  }
}

async function waitFor(pred: () => boolean, timeoutMs: number, label: string): Promise<void> {
  const start = Date.now();
  while (!pred()) {
    if (Date.now() - start > timeoutMs) throw new Error(`Timed out waiting for: ${label}`);
    await new Promise((r) => setTimeout(r, 20));
  }
}

async function playGame(url: string, settings: Settings, label: string): Promise<void> {
  const players = Array.from({ length: 6 }, (_, i) => new SimPlayer(url, `Bot ${i + 1}`, { skipper: i < 4 }));
  await Promise.all(players.map((p) => new Promise<void>((r) => p.socket.on('connect', () => r()))));
  const [host, ...rest] = players as [SimPlayer, ...SimPlayer[]];

  const created = await emit<{ code: string }>(host.socket, 'room:create', { playerId: host.id, name: host.name, settings });
  assert(created.ok, 'create failed');
  const code = created.code;
  for (const p of rest) {
    const res = await emit(p.socket, 'room:join', { code, playerId: p.id, name: p.name });
    assert(res.ok, `join failed: ${!res.ok && res.error}`);
  }
  // Duplicate name check
  await waitFor(() => host.state?.players.length === 6, 2000, 'all joined');

  const start = await emit(host.socket, 'game:start');
  assert(start.ok, `start failed: ${!start.ok && start.error}`);

  // Mid-game refresh: player 3 drops and rejoins during the first pick phase.
  await waitFor(() => players[2]!.state?.phase === 'pick', 10_000, 'first pick phase');
  const beforeRound = players[2]!.state!.round!.number;
  const seat = players[2]!.state!.you;
  await players[2]!.reconnect();
  await waitFor(() => players[2]!.state !== null, 2000, 'rejoin state');
  assert(players[2]!.state!.round!.number === beforeRound, 'rejoined into the same round');
  assert(players[2]!.state!.you === seat, 'rejoined as the same player');
  // Public ids never reveal the secret a client reconnects with.
  assert(players[2]!.state!.players.every((p) => !players.some((q) => q.id === p.id)), 'secrets are not exposed');

  await waitFor(() => host.state?.phase === 'gameover', 120_000, `${label} game over`);
  const st = host.state!;
  assert(st.winners && st.winners.length >= 1, 'has a winner');
  const ids = new Set(st.players.map((p) => p.id));
  assert(st.winners.every((w) => ids.has(w)), 'winners are players');
  assert(st.standings && st.standings.length === 6, 'standings for all players');
  assert(st.standings[0]!.place === 1, 'first place is 1');
  assert(['prompt', 'pick', 'listen', 'results', 'gameover'].every((ph) => host.phasesSeen.has(ph)), 'saw every phase');

  if (settings.mode === 'knockout') {
    const active = st.players.filter((p) => p.status === 'active');
    assert(active.length === st.winners.length, `knockout: remaining active (${active.length}) == winners (${st.winners.length})`);
  } else {
    assert(st.round?.number === settings.rounds, `classic: played ${st.round?.number} of ${settings.rounds} rounds`);
    const best = Math.max(...st.players.map((p) => p.totalScore));
    assert(st.winners.every((w) => st.players.find((p) => p.id === w)!.totalScore === best), 'classic winner has top total');
  }

  const winnerNames = st.winners.map((w) => st.players.find((p) => p.id === w)?.name).join(' & ');
  const totalRatings = players.reduce((a, p) => a + p.ratingsGiven, 0);
  console.log(
    `  ${label}: GAME OVER after ${st.round?.number} round(s). Winner: ${winnerNames}. Ratings cast: ${totalRatings}.`,
  );
  console.log(
    '  standings: ' + st.standings.map((s) => `${s.place}. ${s.name} (${s.totalScore}${s.status === 'eliminated' ? `, out R${s.eliminatedInRound}` : ''})`).join(' | '),
  );

  // Play again resets to the lobby keeping everyone.
  const again = await emit(host.socket, 'game:playAgain');
  assert(again.ok, 'play again');
  await waitFor(() => host.state?.phase === 'lobby' && host.state.players.length === 6, 2000, 'back in lobby');
  for (const p of players) p.socket.disconnect();
}

async function main() {
  const config = { ...loadConfig({}), timeScale: TIME_SCALE, devTools: false, searchMock: true };
  const app = createApp(config);
  const port = await app.listen(0);
  const url = `http://localhost:${port}`;
  console.log(`Simulation server on ${url} (time scale ${TIME_SCALE})`);
  try {
    const runs = Number(process.env.SIM_RUNS ?? 1);
    for (let i = 0; i < runs; i++) {
      await playGame(url, { ...DEFAULT_SETTINGS, mode: 'knockout', vibeMode: 'random' }, 'Knockout');
      await playGame(url, { ...DEFAULT_SETTINGS, mode: 'classic', rounds: 3, vibeMode: 'custom', vibes: ['gym', 'hype'] }, 'Classic');
    }
    console.log('\nSimulation passed.');
  } finally {
    await app.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
