import type { SearchResult } from '@shared/types';
import { BOT_SONGS } from '../botSongs';
import type { SearchProvider } from './types';

/** Offline provider for tests and screenshots (SEARCH_MOCK=true). */
export class MockProvider implements SearchProvider {
  readonly name = 'mock';
  async search(query: string): Promise<SearchResult[]> {
    const q = query.toLowerCase();
    const hits = BOT_SONGS.filter((s) => `${s.title} ${s.channel}`.toLowerCase().includes(q));
    const list = hits.length > 0 ? hits : BOT_SONGS.slice(0, 8);
    return list.slice(0, 10).map((s) => ({
      videoId: s.videoId,
      title: s.title,
      channel: s.channel,
      thumbnail: `https://i.ytimg.com/vi/${s.videoId}/hqdefault.jpg`,
      durationSec: s.durationSec,
    }));
  }
}
