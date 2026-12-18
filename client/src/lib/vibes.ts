import { VIBES, type Vibe } from '@shared/constants';
import { SONGS } from '@shared/songs';

/** Each vibe has its own colors, so every round feels different. */
export const VIBE_COLORS: Record<Vibe, { from: string; to: string }> = {
  hype: { from: '#ff2e88', to: '#ffb020' },
  love: { from: '#ff4f9a', to: '#ff9f8a' },
  sad: { from: '#3b6cff', to: '#9b7bff' },
  anger: { from: '#ff2b2b', to: '#ff8a1f' },
  throwbacks: { from: '#ffb800', to: '#ff5fa8' },
  chill: { from: '#22d3b6', to: '#4aa8ff' },
  gym: { from: '#d4ff3a', to: '#1ed760' },
  unhinged: { from: '#a63dff', to: '#3dffa2' },
};

export const ACCENT_COLORS = { from: '#1ed760', to: '#18b4a8' };

export function vibeGradient(v: Vibe | null, angle = 135): string {
  const c = v ? VIBE_COLORS[v] : ACCENT_COLORS;
  return `linear-gradient(${angle}deg, ${c.from}, ${c.to})`;
}

/** Medium thumbnail: 320x180, no letterbox bars. */
export function artUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
}

export function artForVibe(v: Vibe | null): string[] {
  const list = v ? SONGS.filter((s) => s.vibes.includes(v)) : SONGS;
  return list.map((s) => s.videoId);
}

/** A stable cover image for each vibe tile. */
export const VIBE_COVER: Record<Vibe, string> = {
  hype: 'OPf0YbXqDm0',
  love: '450p7goxZqg',
  sad: 'hLQl3WQQoQ0',
  anger: 'bWXazVhlyxQ',
  throwbacks: 'djV11Xbc914',
  chill: 'bEeaS6fuUoA',
  gym: 'btPJPFnesV4',
  unhinged: '9bZkp7q19f0',
};

export const ALL_VIBES = VIBES;
