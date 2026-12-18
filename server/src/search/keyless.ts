import YouTube from 'youtube-sr';
import type { SearchResult } from '@shared/types';
import { SearchUnavailableError, type SearchProvider } from './types';

/** Keyless fallback using youtube-sr. Works with zero API keys, but is best-effort. */
export class KeylessYouTubeProvider implements SearchProvider {
  readonly name = 'youtube-sr';

  async search(query: string): Promise<SearchResult[]> {
    try {
      const videos = await YouTube.search(query, { type: 'video', limit: 10, safeSearch: true });
      return videos
        .filter((v) => v.id && /^[\w-]{11}$/.test(v.id))
        .map((v) => ({
          videoId: v.id!,
          title: v.title ?? 'Untitled',
          channel: v.channel?.name ?? '',
          thumbnail: `https://i.ytimg.com/vi/${v.id!}/hqdefault.jpg`,
          durationSec: v.duration ? Math.round(v.duration / 1000) : undefined,
        }));
    } catch (err) {
      throw new SearchUnavailableError(`keyless search failed: ${(err as Error).message}`);
    }
  }
}
