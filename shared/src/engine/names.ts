import { MAX_NAME_LENGTH } from '../constants';
import { defaultRng, pick, type Rng } from './rng';

const FIRST = [
  'Breezy', 'Midnight', 'Velvet', 'Neon', 'Funky', 'Cosmic', 'Golden', 'Electric', 'Lo-Fi', 'Groovy',
  'Sonic', 'Lunar', 'Turbo', 'Mellow', 'Crispy', 'Disco', 'Stereo', 'Static', 'Sunset', 'Rogue',
  'Fuzzy', 'Hyper', 'Silky', 'Wild', 'Vinyl', 'Analog', 'Bouncy', 'Smooth', 'Retro', 'Glitchy',
];
const SECOND = [
  'Subwoofer', 'Anthem', 'Bassline', 'Encore', 'Falsetto', 'Remix', 'Cassette', 'Chorus', 'Tempo', 'Riff',
  'Mixtape', 'Snare', 'Crescendo', 'Hook', 'B-Side', 'Groove', 'Turntable', 'Headliner', 'Drop', 'Harmony',
  'Synth', 'Ballad', 'Backbeat', 'Amp', 'Metronome', 'Jukebox', 'Breakdown', 'Echo', 'Kazoo', 'Tambourine',
];

export function randomName(rng: Rng = defaultRng): string {
  return `${pick(FIRST, rng)} ${pick(SECOND, rng)}`;
}

export function sanitizeName(input: string): string {
  // eslint-disable-next-line no-control-regex
  const cleaned = input.replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim();
  return cleaned.slice(0, MAX_NAME_LENGTH).trim();
}

/** Make a name unique within a room by appending a number. */
export function uniqueName(desired: string, taken: readonly string[]): string {
  const lower = new Set(taken.map((t) => t.toLowerCase()));
  if (!lower.has(desired.toLowerCase())) return desired;
  for (let n = 2; n < 100; n++) {
    const suffix = ` ${n}`;
    const candidate = desired.slice(0, MAX_NAME_LENGTH - suffix.length).trimEnd() + suffix;
    if (!lower.has(candidate.toLowerCase())) return candidate;
  }
  return desired.slice(0, MAX_NAME_LENGTH - 4) + ` ${Math.floor(Math.random() * 900 + 100)}`;
}
