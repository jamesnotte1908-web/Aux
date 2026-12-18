import { VIBES, type Vibe } from '../constants';
import type { Prompt, Settings } from '../types';
import { defaultRng, pick, type Rng } from './rng';

export interface SelectedPrompt {
  prompt: Prompt;
  vibe: Vibe;
}

/** Vibes in play for a lobby's settings. */
export function vibePool(settings: Pick<Settings, 'vibeMode' | 'vibes'>): Vibe[] {
  if (settings.vibeMode === 'custom' && settings.vibes.length > 0) return [...settings.vibes];
  return [...VIBES];
}

/**
 * Pick a prompt that has not been used in this game.
 * - everything: any prompt
 * - custom: prompts tagged with any selected vibe
 * - random: first a random vibe (that still has unused prompts), then a prompt from it
 * Falls back to any unused prompt if the pool is exhausted, and only repeats once
 * literally every prompt has been used.
 */
export function selectPrompt(
  prompts: readonly Prompt[],
  settings: Pick<Settings, 'vibeMode' | 'vibes'>,
  usedIds: ReadonlySet<string>,
  rng: Rng = defaultRng,
): SelectedPrompt {
  if (prompts.length === 0) throw new Error('No prompts available');
  const unused = prompts.filter((p) => !usedIds.has(p.id));
  const vibes = vibePool(settings);

  if (settings.vibeMode === 'random') {
    const vibesWithPrompts = vibes.filter((v) => unused.some((p) => p.vibes.includes(v)));
    if (vibesWithPrompts.length > 0) {
      const vibe = pick(vibesWithPrompts, rng);
      const prompt = pick(
        unused.filter((p) => p.vibes.includes(vibe)),
        rng,
      );
      return { prompt, vibe };
    }
  } else {
    const pool = unused.filter((p) => p.vibes.some((v) => vibes.includes(v)));
    if (pool.length > 0) {
      const prompt = pick(pool, rng);
      const vibe = prompt.vibes.find((v) => vibes.includes(v)) ?? prompt.vibes[0]!;
      return { prompt, vibe };
    }
  }

  const fallback = unused.length > 0 ? unused : prompts;
  const prompt = pick(fallback, rng);
  return { prompt, vibe: prompt.vibes[0]! };
}
