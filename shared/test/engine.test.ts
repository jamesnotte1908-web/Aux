import { describe, expect, it } from 'vitest';
import {
  ROOM_CODE_ALPHABET,
  VIBES,
  addRoundToTotals,
  averageRating,
  classicWinners,
  computeStandings,
  cutCount,
  generateRoomCode,
  isValidRoomCode,
  normalizeRoomCode,
  parseYouTubeUrl,
  ratingJudging,
  resolveKnockoutRound,
  resolveRound,
  round2,
  seededRng,
  selectPrompt,
  uniqueName,
  youtubeClipSubmission,
  type Prompt,
  type Song,
} from '@shared/index';
import { PROMPTS } from '@shared/prompts';

const s = (playerId: string, score: number) => ({ playerId, score });
const song = (id = 'dQw4w9WgXcQ'): Song => ({
  videoId: id,
  title: 't',
  channel: 'c',
  thumbnail: '',
  startSec: 10,
  endSec: 30,
});

describe('scoring', () => {
  it('averages and rounds to 2 decimals', () => {
    expect(averageRating([5, 4, 4])).toBe(4.33);
    expect(averageRating([1, 2])).toBe(1.5);
    expect(averageRating([5, 5, 4])).toBe(4.67);
    expect(round2(3.675)).toBe(3.68);
    expect(round2(1.005)).toBe(1.01);
  });

  it('scores 0 with no ratings', () => {
    expect(averageRating([])).toBe(0);
  });

  it('judging: missing submission = 0, own rating ignored, non-submitters rank last', () => {
    const entries = ratingJudging.scoreRound({
      participants: [
        { id: 'a', name: 'A' },
        { id: 'b', name: 'B' },
        { id: 'c', name: 'C' },
      ],
      submissions: { a: song(), b: song() },
      ratings: { a: { b: 4, c: 5, a: 1 }, b: { a: 2, c: 3 } },
    });
    expect(entries.map((e) => [e.playerId, e.score])).toEqual([
      ['a', 4.5],
      ['b', 2.5],
      ['c', 0],
    ]);
    expect(entries[0]!.ratingCount).toBe(2);
    expect(entries[0]!.histogram).toEqual([0, 0, 0, 1, 1]);
    expect(entries[2]!.submitted).toBe(false);
  });

  it('judging: a submitter with no ratings ranks above a non-submitter at the same score', () => {
    const entries = ratingJudging.scoreRound({
      participants: [
        { id: 'a', name: 'A' },
        { id: 'z', name: 'Z' },
      ],
      submissions: { z: song() },
      ratings: {},
    });
    expect(entries.map((e) => e.playerId)).toEqual(['z', 'a']);
  });

  it('ties are compared on the rounded average', () => {
    // 4.333.. and 4.334 both round to 4.33 -> tie
    const a = averageRating([4, 4, 5]);
    const b = round2(4.334);
    expect(a).toBe(b);
  });
});

describe('classic', () => {
  it('sums round totals and finds the winner', () => {
    let totals: Record<string, number> = {};
    totals = addRoundToTotals(totals, { a: 4.33, b: 3.5, c: 0 });
    totals = addRoundToTotals(totals, { a: 2.1, b: 3.5, c: 5 });
    expect(totals).toEqual({ a: 6.43, b: 7, c: 5 });
    expect(classicWinners(totals)).toEqual(['b']);
  });

  it('equal totals share the win', () => {
    expect(classicWinners({ a: 7.5, b: 7.5, c: 3 }).sort()).toEqual(['a', 'b']);
  });

  it('resolveRound ends classic after the configured rounds', () => {
    const entries = ratingJudging.scoreRound({
      participants: [
        { id: 'a', name: 'A' },
        { id: 'b', name: 'B' },
      ],
      submissions: { a: song(), b: song() },
      ratings: { a: { b: 5 }, b: { a: 3 } },
    });
    const mid = resolveRound({ mode: 'classic', roundNumber: 2, totalRounds: 3, entries, totalsBefore: {}, isSuddenDeath: false });
    expect(mid.outcome.gameWinners).toBeNull();
    expect(mid.outcome.roundWinners).toEqual(['a']);
    const end = resolveRound({
      mode: 'classic',
      roundNumber: 3,
      totalRounds: 3,
      entries,
      totalsBefore: { b: 10 },
      isSuddenDeath: false,
    });
    expect(end.outcome.gameWinners).toEqual(['b']);
    expect(end.totalsAfter).toEqual({ a: 5, b: 13 });
  });
});

describe('knockout elimination', () => {
  it('cuts 1 at 7 or fewer, 2 at 8 or more', () => {
    expect(cutCount(3)).toBe(1);
    expect(cutCount(7)).toBe(1);
    expect(cutCount(8)).toBe(2);
    expect(cutCount(12)).toBe(2);
  });

  it('3 players: lowest goes', () => {
    const d = resolveKnockoutRound([s('a', 4), s('b', 3), s('c', 2)], {}, false);
    expect(d.eliminated).toEqual(['c']);
    expect(d.winners).toBeNull();
  });

  it('4 players: lowest goes', () => {
    const d = resolveKnockoutRound([s('a', 4), s('b', 3.5), s('c', 2.25), s('d', 2.26)], {}, false);
    expect(d.eliminated).toEqual(['c']);
  });

  it('5 players: lowest goes', () => {
    const d = resolveKnockoutRound([s('a', 4), s('b', 3), s('c', 5), s('d', 1.5), s('e', 2)], {}, false);
    expect(d.eliminated).toEqual(['d']);
  });

  it('8 players: lowest 2 go', () => {
    const scores = [5, 4.5, 4, 3.5, 3, 2.5, 2, 1].map((v, i) => s(`p${i}`, v));
    const d = resolveKnockoutRound(scores, {}, false);
    expect(d.eliminated.sort()).toEqual(['p6', 'p7']);
  });

  it('9 players: lowest 2 go', () => {
    const scores = [5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1].map((v, i) => s(`p${i}`, v));
    const d = resolveKnockoutRound(scores, {}, false);
    expect(d.eliminated.sort()).toEqual(['p7', 'p8']);
  });

  it('10 players: lowest 2 go', () => {
    const scores = [5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0].map((v, i) => s(`p${i}`, v));
    const d = resolveKnockoutRound(scores, {}, false);
    expect(d.eliminated.sort()).toEqual(['p8', 'p9']);
  });

  it('cut-off tie: everyone tied at the cut-off score goes too', () => {
    const d = resolveKnockoutRound([s('a', 4), s('b', 3), s('c', 2), s('d', 2)], {}, false);
    expect(d.eliminated.sort()).toEqual(['c', 'd']);
    expect(d.suddenDeath).toEqual([]);
  });

  it('cut-off tie with 8+ players: tied with the 2nd-lowest go too', () => {
    const scores = [5, 4, 4, 4, 3, 3, 2, 2, 1].map((v, i) => s(`p${i}`, v));
    const d = resolveKnockoutRound(scores, {}, false);
    // 2nd lowest score is 2 -> p6, p7 (score 2) and p8 (score 1)
    expect(d.eliminated.sort()).toEqual(['p6', 'p7', 'p8']);
  });

  it('cut that leaves exactly one player crowns them', () => {
    const d = resolveKnockoutRound([s('a', 4), s('b', 2), s('c', 2)], {}, false);
    expect(d.eliminated.sort()).toEqual(['b', 'c']);
    expect(d.winners).toEqual(['a']);
  });

  it('all-tied wipe-out triggers sudden death among everyone', () => {
    const d = resolveKnockoutRound([s('a', 3), s('b', 3), s('c', 3), s('d', 3)], {}, false);
    expect(d.eliminated).toEqual([]);
    expect(d.suddenDeath.sort()).toEqual(['a', 'b', 'c', 'd']);
    expect(d.winners).toBeNull();
  });

  it('wipe-out with 8+: strictly lower still go, the tied group plays sudden death', () => {
    const scores = [3, 3, 3, 3, 3, 3, 3, 1].map((v, i) => s(`p${i}`, v));
    const d = resolveKnockoutRound(scores, {}, false);
    expect(d.eliminated).toEqual(['p7']);
    expect(d.suddenDeath).toHaveLength(7);
  });

  it('final two: higher scorer wins', () => {
    const d = resolveKnockoutRound([s('a', 3.5), s('b', 4)], {}, false);
    expect(d.eliminated).toEqual(['a']);
    expect(d.winners).toEqual(['b']);
  });

  it('final two tied: sudden death', () => {
    const d = resolveKnockoutRound([s('a', 4), s('b', 4)], {}, false);
    expect(d.suddenDeath.sort()).toEqual(['a', 'b']);
    expect(d.winners).toBeNull();
  });

  it('sudden death decided normally when no longer tied', () => {
    const d = resolveKnockoutRound([s('a', 4), s('b', 3)], { a: 1, b: 99 }, true);
    expect(d.winners).toEqual(['a']);
  });

  it('sudden death tied again: total score decides', () => {
    const d = resolveKnockoutRound([s('a', 4), s('b', 4)], { a: 12.5, b: 11 }, true);
    expect(d.eliminated).toEqual(['b']);
    expect(d.winners).toEqual(['a']);
    expect(d.note).toMatch(/total score/);
  });

  it('sudden death tied again and totals tied: co-winners', () => {
    const d = resolveKnockoutRound([s('a', 4), s('b', 4)], { a: 12, b: 12 }, true);
    expect(d.winners?.sort()).toEqual(['a', 'b']);
    expect(d.eliminated).toEqual([]);
  });

  it('never leaves 0 players', () => {
    for (let n = 1; n <= 12; n++) {
      for (const sd of [false, true]) {
        const tied = Array.from({ length: n }, (_, i) => s(`p${i}`, 2));
        const d = resolveKnockoutRound(tied, {}, sd);
        const remaining = n - d.eliminated.length;
        expect(remaining).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('single remaining player wins', () => {
    expect(resolveKnockoutRound([s('a', 0)], {}, false).winners).toEqual(['a']);
  });

  it('full simulated knockout always ends with a winner', () => {
    const rng = seededRng(42);
    for (let game = 0; game < 200; game++) {
      let active = Array.from({ length: 3 + (game % 10) }, (_, i) => `p${i}`);
      const totals: Record<string, number> = {};
      let sd = false;
      let winners: string[] | null = null;
      for (let round = 0; round < 50 && !winners; round++) {
        const scores = active.map((id) => s(id, Math.round(rng() * 4) + 1));
        for (const sc of scores) totals[sc.playerId] = (totals[sc.playerId] ?? 0) + sc.score;
        const d = resolveKnockoutRound(scores, totals, sd);
        active = active.filter((id) => !d.eliminated.includes(id));
        expect(active.length).toBeGreaterThan(0);
        sd = d.suddenDeath.length > 0;
        if (sd) active = d.suddenDeath;
        winners = d.winners;
      }
      expect(winners && winners.length).toBeTruthy();
    }
  });
});

describe('standings', () => {
  it('orders winners, then by elimination round, then total', () => {
    const st = computeStandings(
      [
        { playerId: 'a', name: 'A', totalScore: 9, status: 'eliminated', eliminatedInRound: 1 },
        { playerId: 'b', name: 'B', totalScore: 5, status: 'active', eliminatedInRound: null },
        { playerId: 'c', name: 'C', totalScore: 7, status: 'eliminated', eliminatedInRound: 2 },
      ],
      ['b'],
      'knockout',
    );
    expect(st.map((x) => [x.playerId, x.place])).toEqual([
      ['b', 1],
      ['c', 2],
      ['a', 3],
    ]);
  });

  it('shares places on equal classic totals', () => {
    const st = computeStandings(
      [
        { playerId: 'a', name: 'A', totalScore: 9, status: 'active', eliminatedInRound: null },
        { playerId: 'b', name: 'B', totalScore: 9, status: 'active', eliminatedInRound: null },
        { playerId: 'c', name: 'C', totalScore: 2, status: 'active', eliminatedInRound: null },
      ],
      ['a', 'b'],
      'classic',
    );
    expect(st.map((x) => x.place)).toEqual([1, 1, 3]);
  });
});

describe('prompt selection', () => {
  const prompts: Prompt[] = [
    { id: '1', text: 'one', vibes: ['hype'] },
    { id: '2', text: 'two', vibes: ['hype', 'gym'] },
    { id: '3', text: 'three', vibes: ['sad'] },
    { id: '4', text: 'four', vibes: ['love'] },
  ];

  it('never repeats within a game while prompts remain', () => {
    const used = new Set<string>();
    const rng = seededRng(1);
    for (let i = 0; i < PROMPTS.length; i++) {
      const { prompt } = selectPrompt(PROMPTS, { vibeMode: 'everything', vibes: [] }, used, rng);
      expect(used.has(prompt.id)).toBe(false);
      used.add(prompt.id);
    }
    expect(used.size).toBe(PROMPTS.length);
  });

  it('custom pool only returns matching vibes', () => {
    const used = new Set<string>();
    const rng = seededRng(7);
    for (let i = 0; i < 2; i++) {
      const { prompt, vibe } = selectPrompt(prompts, { vibeMode: 'custom', vibes: ['hype'] }, used, rng);
      expect(prompt.vibes).toContain('hype');
      expect(vibe).toBe('hype');
      used.add(prompt.id);
    }
    // Pool exhausted -> falls back to other unused prompts rather than repeating
    const next = selectPrompt(prompts, { vibeMode: 'custom', vibes: ['hype'] }, used, rng);
    expect(used.has(next.prompt.id)).toBe(false);
  });

  it('random mode picks a vibe then a prompt of that vibe', () => {
    const rng = seededRng(3);
    const used = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const { prompt, vibe } = selectPrompt(PROMPTS, { vibeMode: 'random', vibes: [] }, used, rng);
      expect(prompt.vibes).toContain(vibe);
      expect(used.has(prompt.id)).toBe(false);
      used.add(prompt.id);
    }
  });

  it('library covers every vibe', () => {
    for (const v of VIBES) expect(PROMPTS.filter((p) => p.vibes.includes(v)).length).toBeGreaterThanOrEqual(20);
  });
});

describe('room codes', () => {
  it('uses only the safe alphabet', () => {
    expect(ROOM_CODE_ALPHABET).not.toMatch(/[IOL01]/);
    const rng = seededRng(9);
    for (let i = 0; i < 500; i++) {
      const code = generateRoomCode(() => false, rng);
      expect(code).toMatch(/^[A-Z]{4}$/);
      expect(isValidRoomCode(code)).toBe(true);
    }
  });

  it('is unique among live rooms', () => {
    const taken = new Set<string>();
    const rng = seededRng(11);
    for (let i = 0; i < 2000; i++) {
      const code = generateRoomCode((c) => taken.has(c), rng);
      expect(taken.has(code)).toBe(false);
      taken.add(code);
    }
  });

  it('normalizes input', () => {
    expect(normalizeRoomCode(' ab-cd9 ')).toBe('ABCD');
    expect(isValidRoomCode('ABCI')).toBe(false);
  });
});

describe('names', () => {
  it('appends a number for duplicates', () => {
    expect(uniqueName('Neon Drop', ['neon drop'])).toBe('Neon Drop 2');
    expect(uniqueName('Neon Drop', ['Neon Drop', 'Neon Drop 2'])).toBe('Neon Drop 3');
    expect(uniqueName('Unique', ['Other'])).toBe('Unique');
  });
});

describe('youtube helpers', () => {
  it('parses common URL shapes', () => {
    expect(parseYouTubeUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10')).toBe('dQw4w9WgXcQ');
    expect(parseYouTubeUrl('https://youtu.be/dQw4w9WgXcQ?si=abc')).toBe('dQw4w9WgXcQ');
    expect(parseYouTubeUrl('https://music.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(parseYouTubeUrl('youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(parseYouTubeUrl('https://m.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(parseYouTubeUrl('never gonna give you up')).toBeNull();
    expect(parseYouTubeUrl('https://open.spotify.com/track/xyz')).toBeNull();
  });

  it('validates submissions', () => {
    const ok = youtubeClipSubmission.validate(
      { videoId: 'dQw4w9WgXcQ', title: ' Rick &amp; Roll ', channel: 'X', thumbnail: 'javascript:alert(1)', startSec: 40, endSec: 60 },
      { clipLength: 20 },
    );
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.value.title).toBe('Rick & Roll');
      expect(ok.value.thumbnail).toBe('https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg');
    }
    expect(youtubeClipSubmission.validate({ videoId: 'bad', startSec: 0, endSec: 20 }, { clipLength: 20 }).ok).toBe(false);
    expect(youtubeClipSubmission.validate({ videoId: 'dQw4w9WgXcQ', startSec: 0, endSec: 30 }, { clipLength: 20 }).ok).toBe(false);
    expect(youtubeClipSubmission.validate({ videoId: 'dQw4w9WgXcQ', startSec: -1, endSec: 19 }, { clipLength: 20 }).ok).toBe(false);
    expect(youtubeClipSubmission.validate({ videoId: 'dQw4w9WgXcQ', startSec: 0, endSec: 20.8 }, { clipLength: 20 }).ok).toBe(true);
  });
});
