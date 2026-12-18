import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, DURATIONS, QUICK_PLAY_SETTINGS, type SearchResult } from '@shared/index';
import { Room } from '../src/room';
import { RoomManager } from '../src/rooms';
import { startKeepAwake } from '../src/keepAwake';
import { addBot, chooseBotSong, driveBots, removeBot } from '../src/bots';
import { BOT_SONGS } from '../src/botSongs';
import { publicIdFor } from '../src/sockets';
import { LruCache, RateLimiter } from '../src/search/cache';
import { parseIsoDuration } from '../src/search/official';
import { SearchService, filterResults } from '../src/search/service';
import { QuotaExceededError, type SearchProvider } from '../src/search/types';

const r = (videoId: string, title: string, durationSec?: number): SearchResult => ({
  videoId,
  title,
  channel: 'c',
  thumbnail: '',
  durationSec,
});

function provider(name: string, impl: (q: string) => Promise<SearchResult[]>): SearchProvider & { calls: number } {
  const p = {
    name,
    calls: 0,
    search: async (q: string) => {
      p.calls += 1;
      return impl(q);
    },
  };
  return p;
}

describe('search service', () => {
  const quiet = () => {};

  it('filters by duration and pushes junk down', () => {
    const out = filterResults([
      r('aaaaaaaaaaa', 'Song (Reaction)', 200),
      r('bbbbbbbbbbb', 'Song', 200),
      r('ccccccccccc', 'Short', 10),
      r('ddddddddddd', 'Mix', 20 * 60),
      r('eeeeeeeeeee', 'Unknown length'),
    ]);
    expect(out.map((x) => x.videoId)).toEqual(['bbbbbbbbbbb', 'eeeeeeeeeee', 'aaaaaaaaaaa']);
  });

  it('caches by normalized query', async () => {
    const fb = provider('fb', async () => [r('aaaaaaaaaaa', 'x', 100)]);
    const svc = new SearchService({ primary: null, fallback: fb, log: quiet });
    await svc.search('Queen  Bohemian');
    const second = await svc.search('  queen bohemian ');
    expect(fb.calls).toBe(1);
    expect(second.ok && second.source).toBe('cache');
  });

  it('falls back to keyless when the official quota is exhausted', async () => {
    const official = provider('official', async () => {
      throw new QuotaExceededError();
    });
    const fb = provider('fb', async () => [r('aaaaaaaaaaa', 'x', 100)]);
    const log = vi.fn();
    const svc = new SearchService({ primary: official, fallback: fb, log });
    const res = await svc.search('first');
    expect(res.ok && res.source).toBe('fb');
    expect(log.mock.calls[0]![0]).toMatch(/quota/i);
    await svc.search('second');
    expect(official.calls).toBe(1); // backed off
  });

  it('returns a friendly error when everything fails', async () => {
    const fb = provider('fb', async () => {
      throw new Error('boom');
    });
    const svc = new SearchService({ primary: null, fallback: fb, log: quiet });
    const res = await svc.search('anything');
    expect(res).toEqual({ ok: false, status: 502, error: 'Search is having a moment, try again' });
  });

  it('resolves pasted YouTube links via lookup and rejects Spotify', async () => {
    const fb = provider('fb', async () => []);
    const lookup = vi.fn(async (id: string) => r(id, 'Pasted'));
    const svc = new SearchService({ primary: null, fallback: fb, lookup, log: quiet });
    const res = await svc.search('https://youtu.be/dQw4w9WgXcQ');
    expect(res.ok && res.results[0]!.videoId).toBe('dQw4w9WgXcQ');
    expect(fb.calls).toBe(0);
    const spotify = await svc.search('https://open.spotify.com/track/123');
    expect(spotify.ok).toBe(false);
    if (!spotify.ok) expect(spotify.error).toBe('Paste a YouTube link, or search by song name');
  });

  it('parses ISO durations', () => {
    expect(parseIsoDuration('PT4M13S')).toBe(253);
    expect(parseIsoDuration('PT1H2M')).toBe(3720);
    expect(parseIsoDuration('PT45S')).toBe(45);
  });
});

describe('cache + rate limit', () => {
  it('LRU evicts oldest and expires entries', () => {
    let now = 0;
    const c = new LruCache<number>(2, 100, () => now);
    c.set('a', 1);
    c.set('b', 2);
    c.get('a');
    c.set('c', 3);
    expect(c.get('b')).toBeUndefined();
    expect(c.get('a')).toBe(1);
    now = 200;
    expect(c.get('a')).toBeUndefined();
  });

  it('rate limits per key per window', () => {
    let now = 0;
    const rl = new RateLimiter(3, 1000, () => now);
    expect([rl.allow('ip'), rl.allow('ip'), rl.allow('ip'), rl.allow('ip')]).toEqual([true, true, true, false]);
    expect(rl.allow('other')).toBe(true);
    now = 1001;
    expect(rl.allow('ip')).toBe(true);
  });
});

describe('room', () => {
  const rooms: Room[] = [];
  afterEach(() => {
    rooms.forEach((x) => x.destroy());
    rooms.length = 0;
  });

  function makeRoom(players = 3) {
    const room = new Room('ABCD', { id: 'host-0000', name: 'Host' }, { ...DEFAULT_SETTINGS }, {
      timeScale: 1,
      devTools: false,
      onChange: () => {},
    });
    rooms.push(room);
    for (let i = 1; i < players; i++) room.join(`player-000${i}`, `P${i}`);
    return room;
  }

  it('makes names unique and enforces the player cap', () => {
    const room = makeRoom(1);
    const a = room.join('player-aaaa', 'Host');
    expect('player' in a && a.player.name).toBe('Host 2');
    for (let i = 0; i < 10; i++) room.join(`player-x${i}xx`, `X${i}`);
    const full = room.join('player-full', 'Late');
    expect('error' in full && full.error).toMatch(/full/);
  });

  it('requires 3 players and refuses joins after start', () => {
    const room = makeRoom(2);
    expect(room.start('host-0000')).toMatch(/at least 3/);
    room.join('player-0003', 'P3');
    expect(room.start('player-0001')).toMatch(/Only the host/);
    expect(room.start('host-0000')).toBeNull();
    expect(room.phase).toBe('prompt');
    const late = room.join('player-late', 'Late');
    expect('error' in late && late.error).toMatch(/already started/);
    // A known player can always rejoin.
    const back = room.join('player-0001', null);
    expect('player' in back && back.rejoined).toBe(true);
  });

  it('never leaks authorship before results and blocks self-rating', () => {
    vi.useFakeTimers();
    try {
      const room = makeRoom(3);
      room.start('host-0000');
      vi.advanceTimersByTime(15_000);
      expect(room.phase).toBe('pick');
      const ids = ['host-0000', 'player-0001', 'player-0002'];
      ids.forEach((id, i) =>
        expect(room.submit(id, { videoId: `vid${i}aaaaaaa`.slice(0, 11), title: 'T', channel: 'C', startSec: 10, endSec: 30 })).toBeNull(),
      );
      expect(room.phase).toBe('listen');
      const snap = room.snapshotFor('player-0001');
      expect(snap.round?.outcome).toBeNull();
      expect(JSON.stringify(snap)).not.toContain('"authorId"');
      const listen = room.currentListen()!;
      expect(room.rate(listen.authorId, listen.index, 5)).toMatch(/own song/);
      const viewer = room.snapshotFor(listen.authorId);
      expect(viewer.round?.listen?.isYours).toBe(true);
      expect(viewer.round?.listen?.canRate).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('kicks on majority vote and reassigns host when the host leaves', () => {
    const room = makeRoom(4);
    room.voteKick('player-0001', 'player-0003');
    expect(room.players.has('player-0003')).toBe(true);
    room.voteKick('player-0002', 'player-0003');
    // 3 other connected humans: 2 votes > 1.5 -> kicked
    expect(room.players.has('player-0003')).toBe(false);
    const again = room.join('player-0003', 'Back');
    expect('error' in again).toBe(true);
    room.removePlayer('host-0000');
    expect(room.hostId).toBe('player-0001');
  });

  it('skips the prompt on a strict majority, as many times as people want', () => {
    const room = makeRoom(4);
    room.start('host-0000');
    const first = room.snapshotFor('host-0000').round!.prompt.text;
    expect(room.snapshotFor('host-0000').round!.skipNeeded).toBe(3);
    room.voteSkip('host-0000');
    room.voteSkip('player-0001');
    expect(room.snapshotFor('host-0000').round!.prompt.text).toBe(first);
    room.voteSkip('player-0002');
    expect(room.snapshotFor('host-0000').round!.prompt.text).not.toBe(first);
    for (let n = 0; n < 6; n++) {
      const before = room.snapshotFor('host-0000').round!.prompt.text;
      for (const id of ['host-0000', 'player-0001', 'player-0002']) expect(room.voteSkip(id)).toBeNull();
      expect(room.snapshotFor('host-0000').round!.prompt.text).not.toBe(before);
    }
  });

  it('validates clip length on submit', () => {
    vi.useFakeTimers();
    try {
      const room = makeRoom(3);
      room.start('host-0000');
      vi.advanceTimersByTime(15_000);
      expect(room.submit('host-0000', { videoId: 'dQw4w9WgXcQ', startSec: 0, endSec: 45 })).toMatch(/20 seconds/);
      expect(room.submit('host-0000', { videoId: 'not valid!!', startSec: 0, endSec: 20 })).toMatch(/Invalid/);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('keyless results-page parser', () => {
  it('extracts videos defensively from ytInitialData', async () => {
    const { parseResultsPage, parseDuration } = await import('../src/search/keyless');
    const data = {
      contents: {
        list: [
          { videoRenderer: { videoId: 'aaaaaaaaaaa', title: { runs: [{ text: 'Song "A" {live}' }] }, ownerText: { runs: [{ text: 'Artist A and B' }] }, lengthText: { simpleText: '3:25' } } },
          { videoRenderer: { videoId: 'bbbbbbbbbbb', title: { runs: [{ text: 'Livestream' }] } } },
          { channelRenderer: { channelId: 'x' } },
          { shelf: { items: [{ videoRenderer: { videoId: 'ccccccccccc', title: { simpleText: 'Nested' }, longBylineText: { runs: [{ text: 'C' }] }, lengthText: { simpleText: '1:02:03' } } }] } },
          { videoRenderer: { videoId: 'aaaaaaaaaaa', title: { runs: [{ text: 'dup' }] }, lengthText: { simpleText: '1:00' } } },
        ],
      },
    };
    const html = `<html><script>var ytInitialData = ${JSON.stringify(data)};</script></html>`;
    const out = parseResultsPage(html);
    expect(out.map((r) => [r.videoId, r.title, r.channel, r.durationSec])).toEqual([
      ['aaaaaaaaaaa', 'Song "A" {live}', 'Artist A and B', 205],
      ['ccccccccccc', 'Nested', 'C', 3723],
    ]);
    expect(parseDuration('4:13')).toBe(253);
    expect(() => parseResultsPage('<html>consent page</html>')).toThrow();
  });
});

describe('bots', () => {
  const rooms: Room[] = [];
  afterEach(() => {
    rooms.forEach((x) => x.destroy());
    rooms.length = 0;
    vi.useRealTimers();
  });

  function soloRoom(bots: number, mode: 'classic' | 'knockout' = 'classic') {
    const room = new Room('BOTS', { id: 'human-0001', name: 'Me' }, { ...DEFAULT_SETTINGS, mode, rounds: 3 }, {
      timeScale: 1,
      devTools: false,
      onChange: () => {},
      onPhase: driveBots,
    });
    rooms.push(room);
    for (let i = 0; i < bots; i++) addBot(room);
    return room;
  }

  it('lets one human play a full game against bots', () => {
    vi.useFakeTimers();
    for (const mode of ['classic', 'knockout'] as const) {
      const room = soloRoom(3, mode);
      expect(room.start('human-0001')).toBeNull();
      let submittedRound = 0;
      for (let t = 0; t < 3600 && room.phase !== 'gameover'; t++) {
        if (room.phase === 'pick' && submittedRound !== room.roundNumber && room.roundParticipants().includes('human-0001')) {
          submittedRound = room.roundNumber;
          room.submit('human-0001', { videoId: 'dQw4w9WgXcQ', startSec: 30, endSec: 50 });
        }
        vi.advanceTimersByTime(1000);
      }
      expect(room.phase).toBe('gameover');
      const snap = room.snapshotFor('human-0001');
      expect(snap.winners?.length).toBeGreaterThan(0);
      // Bots actually rated the human's songs.
      expect(snap.standings?.find((x) => x.playerId === 'human-0001')).toBeTruthy();
    }
  });

  it('bots never pick the same song in a round and lean on the vibe', () => {
    const room = soloRoom(0);
    for (let i = 0; i < 11; i++) addBot(room);
    vi.useFakeTimers();
    room.start('human-0001');
    vi.advanceTimersByTime(15_000);
    expect(room.phase).toBe('pick');
    vi.advanceTimersByTime(30_000);
    const picks = [...room.round!.submissions.values()].map((x) => x.videoId);
    expect(picks.length).toBe(11);
    expect(new Set(picks).size).toBe(11);
    const vibe = room.round!.vibe;
    const onVibe = picks.filter((id) => BOT_SONGS.find((b) => b.videoId === id)?.vibes.includes(vibe)).length;
    expect(onVibe).toBeGreaterThan(0);
    expect(chooseBotSong(room).videoId).toBeTruthy();
  });

  it('removes bots, ignores bots for skip votes, and ends when the last human leaves', () => {
    const room = soloRoom(2);
    expect(room.present().length).toBe(3);
    expect(removeBot(room)).toBe(true);
    expect(room.present().length).toBe(2);
    addBot(room);
    vi.useFakeTimers();
    room.start('human-0001');
    expect(room.snapshotFor('human-0001').round!.skipNeeded).toBe(1);
    room.removePlayer('human-0001');
    expect(room.phase).toBe('gameover');
  });
});

describe('fixes from the full review', () => {
  const rooms: Room[] = [];
  afterEach(() => {
    rooms.forEach((x) => x.destroy());
    rooms.length = 0;
    vi.useRealTimers();
  });
  function room4(mode: 'classic' | 'knockout' = 'classic') {
    const room = new Room('FIXS', { id: 'h', name: 'Host' }, { ...DEFAULT_SETTINGS, mode, rounds: 3 }, { timeScale: 1, devTools: false, onChange: () => {} });
    rooms.push(room);
    for (const id of ['a', 'b', 'c']) room.join(id, id.toUpperCase());
    return room;
  }
  const song = { videoId: 'dQw4w9WgXcQ', startSec: 30, endSec: 50 };

  it('public ids are stable one-way hashes of the secret', () => {
    expect(publicIdFor('secret-one')).toBe(publicIdFor('secret-one'));
    expect(publicIdFor('secret-one')).not.toBe(publicIdFor('secret-two'));
    expect(publicIdFor('secret-one')).not.toContain('secret');
  });

  it('a player who drops during picks gets a short grace instead of losing their pick', () => {
    vi.useFakeTimers();
    const room = room4();
    room.start('h');
    vi.advanceTimersByTime(15_000);
    expect(room.phase).toBe('pick');
    room.disconnect('c');
    for (const id of ['h', 'a', 'b']) room.submit(id, song);
    expect(room.phase).toBe('pick');
    expect(room.phaseEndsAt! - Date.now()).toBeLessThanOrEqual(15_000);
    room.join('c', null);
    room.submit('c', song);
    expect(room.phase).toBe('listen');
  });

  it('skip goes through when a non-voter drops and the bar lowers', () => {
    vi.useFakeTimers();
    const room = room4();
    room.start('h');
    const first = room.round!.prompt.text;
    room.voteSkip('h');
    room.voteSkip('a');
    expect(room.round!.prompt.text).toBe(first); // needs 3 of 4
    room.disconnect('c');
    expect(room.round!.prompt.text).not.toBe(first); // now 2 of 3
  });

  it('a player who closes the page mid-game keeps their seat however long they are gone', () => {
    vi.useFakeTimers();
    const room = room4();
    room.start('h');
    room.disconnect('c');
    vi.advanceTimersByTime(DURATIONS.reconnectGrace + 10);
    expect(room.isInGame()).toBe(true);
    expect(room.players.get('c')!.status).toBe('active');
    room.join('c', null);
    expect(room.players.get('c')!.connected).toBe(true);
    // Once the game is over, a player who never came back is cleared out.
    room.disconnect('c');
    room.endGameEarly();
    vi.advanceTimersByTime(DURATIONS.reconnectGrace * 2 + 10);
    expect(room.players.has('c')).toBe(false);
  });

  it('a player gone from the lobby frees their seat after the grace', () => {
    vi.useFakeTimers();
    const room = room4();
    room.disconnect('c');
    vi.advanceTimersByTime(DURATIONS.reconnectGrace + 10);
    expect(room.players.has('c')).toBe(false);
  });

  it('reactions only flow during a clip, anonymously, and spam is capped', () => {
    vi.useFakeTimers();
    const got: Array<[string, number]> = [];
    const room = new Room('REAC', { id: 'h', name: 'Host' }, { ...DEFAULT_SETTINGS, rounds: 3 }, {
      timeScale: 1,
      devTools: false,
      onChange: () => {},
      onReaction: (_room, from, r) => got.push([from, r]),
    });
    rooms.push(room);
    for (const id of ['a', 'b']) room.join(id, id.toUpperCase());
    room.react('a', 0);
    expect(got).toHaveLength(0); // lobby: ignored
    room.start('h');
    vi.advanceTimersByTime(15_000);
    for (const id of ['h', 'a', 'b']) room.submit(id, song);
    expect(room.phase).toBe('listen');
    expect(room.react('a', 99)).toBeTruthy();
    for (let i = 0; i < 20; i++) room.react('a', 1);
    expect(got.length).toBe(8);
    vi.advanceTimersByTime(3_100);
    room.react('a', 2);
    expect(got.at(-1)).toEqual(['a', 2]);
  });

  it('host controls move to a connected player when the host drops', () => {
    const room = room4();
    room.disconnect('h');
    expect(room.hostId).not.toBe('h');
    expect(room.start(room.hostId)).toBeNull();
  });

  it('knockout ends with the last active player when the others leave', () => {
    vi.useFakeTimers();
    const room = room4('knockout');
    room.start('h');
    room.removePlayer('a');
    room.removePlayer('b');
    expect(room.phase).not.toBe('gameover');
    room.players.get('c')!.status = 'eliminated';
    room.removePlayer('h');
    expect(room.phase).toBe('gameover');
  });

  it('new players can join on the game-over screen', () => {
    vi.useFakeTimers();
    const room = room4();
    room.start('h');
    room.removePlayer('a');
    room.removePlayer('b');
    room.removePlayer('c');
    expect(room.phase).toBe('gameover');
    expect('player' in room.join('late', 'Late')).toBe(true);
  });
});

describe('quick play (public rooms)', () => {
  let manager: RoomManager;
  afterEach(() => {
    manager?.close();
    vi.useRealTimers();
  });
  const make = () => {
    manager = new RoomManager({ timeScale: 1, devTools: false, onChange: () => {} });
    return manager;
  };

  it('matches randoms into the same open lobby, never into private rooms', () => {
    vi.useFakeTimers();
    const m = make();
    m.create({ id: 'friend', name: 'F' }, { ...QUICK_PLAY_SETTINGS });
    expect(m.findPublic('x')).toBeNull();
    const open = m.create({ id: 'r1', name: 'R1' }, { ...QUICK_PLAY_SETTINGS }, { isPublic: true });
    expect(m.findPublic('r2')).toBe(open);
    open.join('r2', 'R2');
    // a fuller lobby wins over an emptier one
    m.create({ id: 'r3', name: 'R3' }, { ...QUICK_PLAY_SETTINGS }, { isPublic: true });
    expect(m.findPublic('r4')).toBe(open);
    expect(m.publicStats().openRooms).toBe(2);
  });

  it('a public lobby counts down once two people are in, fills with bots and starts', () => {
    vi.useFakeTimers();
    const m = make();
    const room = m.create({ id: 'r1', name: 'R1' }, { ...QUICK_PLAY_SETTINGS }, { isPublic: true });
    expect(room.phaseEndsAt).toBeNull();
    room.join('r2', 'R2');
    expect(room.phaseEndsAt).not.toBeNull();
    room.removePlayer('r2');
    expect(room.phaseEndsAt).toBeNull(); // cancelled
    room.join('r2', 'R2');
    vi.advanceTimersByTime(DURATIONS.publicAutoStart + 10);
    expect(room.isInGame()).toBe(true);
    expect(room.present().length).toBeGreaterThanOrEqual(3);
    expect(m.findPublic('r9')).toBeNull(); // in-game rooms aren't offered
  });

  it('a finished public game rolls into the next lobby on its own', () => {
    vi.useFakeTimers();
    const m = make();
    const room = m.create({ id: 'r1', name: 'R1' }, { ...QUICK_PLAY_SETTINGS }, { isPublic: true });
    room.join('r2', 'R2');
    room.join('r3', 'R3');
    room.start('r1');
    room.endGameEarly();
    expect(room.phase).toBe('gameover');
    vi.advanceTimersByTime(DURATIONS.publicNextGame + 10);
    expect(room.phase).toBe('lobby');
  });

  it('the host of a public room cannot kick alone', () => {
    const m = make();
    const room = m.create({ id: 'r1', name: 'R1' }, { ...QUICK_PLAY_SETTINGS }, { isPublic: true });
    room.join('r2', 'R2');
    room.join('r3', 'R3');
    room.join('r4', 'R4');
    room.voteKick('r1', 'r4');
    expect(room.players.has('r4')).toBe(true);
    room.voteKick('r2', 'r4');
    expect(room.players.has('r4')).toBe(false);
  });
});

describe('keep awake', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('is off without a public URL, and pings /api/health on an interval when set', async () => {
    expect(startKeepAwake({})).toBeNull();
    expect(startKeepAwake({ RENDER_EXTERNAL_URL: 'https://x.example', KEEP_AWAKE: 'false' })).toBeNull();
    vi.useFakeTimers();
    const calls: string[] = [];
    vi.stubGlobal('fetch', async (u: string) => {
      calls.push(u);
      return { ok: true } as Response;
    });
    const stop = startKeepAwake({ RENDER_EXTERNAL_URL: 'https://x.example' }, 1000)!;
    await vi.advanceTimersByTimeAsync(3100);
    stop();
    expect(calls.length).toBeGreaterThanOrEqual(3);
    expect(new Set(calls)).toEqual(new Set(['https://x.example/api/health']));
  });
});
