import { MAX_PLAYERS } from '@shared/constants';
import { z } from 'zod';
import { CLIP_OPTIONS, ROUND_OPTIONS, VIBES } from '@shared/constants';

const playerId = z.string().min(8).max(64).regex(/^[\w-]+$/);
const name = z.string().max(60);

export const settingsSchema = z
  .object({
    vibeMode: z.enum(['custom', 'everything', 'random']),
    vibes: z.array(z.enum(VIBES)).max(VIBES.length),
    mode: z.enum(['classic', 'knockout']),
    rounds: z.union(ROUND_OPTIONS.map((n) => z.literal(n)) as unknown as [z.ZodLiteral<3>, z.ZodLiteral<5>]),
    clipLength: z.union(CLIP_OPTIONS.map((n) => z.literal(n)) as unknown as [z.ZodLiteral<15>, z.ZodLiteral<20>]),
    judgingMode: z.literal('rating').default('rating'),
    submissionType: z.literal('youtube').default('youtube'),
  })
  .refine((s) => s.vibeMode !== 'custom' || s.vibes.length > 0, { message: 'Pick at least one vibe' })
  .transform((s) => ({ ...s, vibes: s.vibeMode === 'custom' ? [...new Set(s.vibes)] : [] }));

export const createSchema = z.object({
  playerId,
  name,
  settings: settingsSchema,
  bots: z.number().int().min(0).max(MAX_PLAYERS - 1).optional(),
  isPublic: z.boolean().optional(),
});
export const joinSchema = z.object({ code: z.string().min(1).max(10), playerId, name: name.optional() });
export const settingsUpdateSchema = z.object({ settings: settingsSchema });
export const submitSchema = z.object({
  videoId: z.string().max(20),
  title: z.string().max(500).optional(),
  channel: z.string().max(300).optional(),
  thumbnail: z.string().max(500).optional(),
  startSec: z.number().finite().min(0).max(24 * 3600),
  endSec: z.number().finite().min(0).max(24 * 3600),
});
export const rateSchema = z.object({ index: z.number().int().min(0).max(100), value: z.number().int().min(1).max(5) });
export const kickSchema = z.object({ targetId: z.string().min(1).max(64) });
export const syncSchema = z.object({ clientTime: z.number().finite() });
export const reactSchema = z.object({ r: z.number().int().min(0).max(31) });
export const quickSchema = z.object({ playerId, name: name.optional() });
