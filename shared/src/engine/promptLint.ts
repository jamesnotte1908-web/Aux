import { VIBES, type Vibe } from '../constants';

export const MIN_PROMPTS_TOTAL = 160;
export const MIN_PROMPTS_PER_VIBE = 20;

export interface PromptLintReport {
  errors: string[];
  total: number;
  perVibe: Record<Vibe, number>;
}

export function lintPrompts(raw: unknown): PromptLintReport {
  const errors: string[] = [];
  const perVibe = Object.fromEntries(VIBES.map((v) => [v, 0])) as Record<Vibe, number>;
  if (!Array.isArray(raw)) return { errors: ['prompts.json must be an array'], total: 0, perVibe };
  const ids = new Set<string>();
  const texts = new Set<string>();
  raw.forEach((item: unknown, i) => {
    const p = item as { id?: unknown; text?: unknown; vibes?: unknown };
    const where = `#${i} (${String(p?.id)})`;
    if (typeof p?.id !== 'string' || !p.id) errors.push(`${where}: missing id`);
    else if (ids.has(p.id)) errors.push(`${where}: duplicate id`);
    else ids.add(p.id);
    if (typeof p?.text !== 'string' || !p.text.trim()) errors.push(`${where}: empty text`);
    else {
      const norm = p.text.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (texts.has(norm)) errors.push(`${where}: duplicate text "${p.text}"`);
      texts.add(norm);
    }
    if (!Array.isArray(p?.vibes) || p.vibes.length < 1 || p.vibes.length > 3) {
      errors.push(`${where}: needs 1-3 vibes`);
    } else {
      for (const v of p.vibes) {
        if (!(VIBES as readonly string[]).includes(v)) errors.push(`${where}: unknown vibe "${String(v)}"`);
        else perVibe[v as Vibe] += 1;
      }
    }
  });
  if (raw.length < MIN_PROMPTS_TOTAL) errors.push(`only ${raw.length} prompts, need ${MIN_PROMPTS_TOTAL}+`);
  for (const v of VIBES) {
    if (perVibe[v] < MIN_PROMPTS_PER_VIBE) errors.push(`vibe "${v}" has ${perVibe[v]} prompts, need ${MIN_PROMPTS_PER_VIBE}+`);
  }
  return { errors, total: raw.length, perVibe };
}
