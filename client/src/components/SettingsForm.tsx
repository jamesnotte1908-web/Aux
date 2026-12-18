import { CLIP_OPTIONS, ROUND_OPTIONS, VIBES, VIBE_LABELS, type Vibe } from '@shared/constants';
import type { Settings } from '@shared/types';
import { Segmented } from './Segmented';
import { VibeTile } from './VibeTile';
import { VIBE_COVER } from '../lib/vibes';

const ALL_COVERS = Object.values(VIBE_COVER);
const MIXED_COVERS = ['y6120QOlsfU', 'k85mRPqvMbE', 'L_jWHffIx5E', 'FTQbiNvZqaY', 'DyDfgMOUjCI', 'q0hyYWKXF0Q'];

export function SettingsForm({ value, onChange }: { value: Settings; onChange: (s: Settings) => void }) {
  const toggleVibe = (v: Vibe) => {
    const current = value.vibeMode === 'custom' ? value.vibes : [];
    const vibes = current.includes(v) ? current.filter((x) => x !== v) : [...current, v];
    onChange({ ...value, vibeMode: vibes.length ? 'custom' : 'everything', vibes });
  };

  return (
    <div className="flex flex-col gap-7">
      <section>
        <SectionTitle title="Pick the vibes" hint="Prompts are drawn from these" />
        <div className="grid grid-cols-2 gap-2.5">
          <VibeTile
            collage={ALL_COVERS}
            label="Everything"
            subtitle="Every vibe in the mix"
            selected={value.vibeMode === 'everything'}
            onToggle={() => onChange({ ...value, vibeMode: 'everything', vibes: [] })}
          />
          <VibeTile
            collage={MIXED_COVERS}
            label="Random"
            subtitle="A surprise vibe each round"
            selected={value.vibeMode === 'random'}
            onToggle={() => onChange({ ...value, vibeMode: 'random', vibes: [] })}
          />
          {VIBES.map((v) => (
            <VibeTile
              key={v}
              vibe={v}
              label={VIBE_LABELS[v].label}
              subtitle={VIBE_LABELS[v].subtitle}
              selected={value.vibeMode === 'custom' && value.vibes.includes(v)}
              onToggle={() => toggleVibe(v)}
            />
          ))}
        </div>
      </section>

      <section>
        <SectionTitle
          title="Mode"
          hint={value.mode === 'knockout' ? 'Lowest score each round is out. Last one standing wins.' : 'Fixed rounds. Most points wins.'}
        />
        <Segmented
          label="Game mode"
          value={value.mode}
          onChange={(mode) => onChange({ ...value, mode })}
          options={[
            { value: 'classic', label: 'Classic' },
            { value: 'knockout', label: 'Knockout' },
          ]}
        />
      </section>

      {value.mode === 'classic' && (
        <section className="animate-fade-up">
          <SectionTitle title="Rounds" />
          <Segmented
            label="Rounds"
            value={value.rounds}
            onChange={(rounds) => onChange({ ...value, rounds })}
            options={ROUND_OPTIONS.map((r) => ({ value: r, label: String(r) }))}
          />
        </section>
      )}

      <section>
        <SectionTitle title="Clip length" hint="How long each song plays" />
        <Segmented
          label="Clip length"
          value={value.clipLength}
          onChange={(clipLength) => onChange({ ...value, clipLength })}
          options={CLIP_OPTIONS.map((c) => ({ value: c, label: `${c}s` }))}
        />
      </section>
    </div>
  );
}

export function SectionTitle({ title, hint, flush }: { title: string; hint?: string; flush?: boolean }) {
  return (
    <div className={flush ? '' : 'mb-3'}>
      <h2 className="text-[13px] font-bold uppercase tracking-[0.08em] text-white/90">{title}</h2>
      {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
    </div>
  );
}

export function settingsSummary(s: Settings): string[] {
  const vibes =
    s.vibeMode === 'everything' ? ['Everything'] : s.vibeMode === 'random' ? ['Random vibes'] : s.vibes.map((v) => VIBE_LABELS[v].label);
  return [...vibes, s.mode === 'knockout' ? 'Knockout' : `Classic · ${s.rounds} rounds`, `${s.clipLength}s clips`];
}
