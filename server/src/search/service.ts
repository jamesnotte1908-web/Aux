import type { SearchResult } from '@shared/types';
import { isUnsupportedMusicLink, looksLikeUrl, parseYouTubeUrl } from '@shared/engine/youtube';
import { LruCache } from './cache';
import { lookupVideo } from './oembed';
import { QuotaExceededError, type SearchProvider } from './types';

export type SearchResponse =
  | { ok: true; results: SearchResult[]; source: string }
  | { ok: false; error: string; status: number };

const JUNK = /\b(reaction|reacts?|10 hours?|1 hour|one hour|slowed|reverb|nightcore|8d audio|sped up|tutorial|karaoke|lesson|cover by|how to)\b/i;

export function normalizeQuery(q: string): string {
  return q.toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Drop clips under 30s / over 15 min (if known) and push obvious junk to the bottom. */
export function filterResults(results: SearchResult[]): SearchResult[] {
  const ok = results.filter((r) => r.durationSec === undefined || (r.durationSec >= 30 && r.durationSec <= 15 * 60));
  const good = ok.filter((r) => !JUNK.test(r.title));
  const junk = ok.filter((r) => JUNK.test(r.title));
  return [...good, ...junk];
}

export interface SearchServiceOptions {
  primary: SearchProvider | null;
  fallback: SearchProvider;
  lookup?: typeof lookupVideo;
  log?: (msg: string) => void;
}

export class SearchService {
  private readonly cache = new LruCache<SearchResult[]>(500, 10 * 60 * 1000);
  private quotaBlockedUntil = 0;
  private readonly lookup: typeof lookupVideo;
  private readonly log: (msg: string) => void;

  constructor(private readonly opts: SearchServiceOptions) {
    this.lookup = opts.lookup ?? lookupVideo;
    this.log = opts.log ?? ((m) => console.warn(m));
  }

  async search(rawQuery: string): Promise<SearchResponse> {
    const query = rawQuery.trim().slice(0, 200);
    if (query.length < 2) return { ok: true, results: [], source: 'none' };

    if (isUnsupportedMusicLink(query)) {
      return { ok: false, status: 400, error: 'Paste a YouTube link, or search by song name' };
    }
    const videoId = parseYouTubeUrl(query);
    if (videoId) return this.byLink(videoId);
    if (looksLikeUrl(query)) {
      return { ok: false, status: 400, error: 'Paste a YouTube link, or search by song name' };
    }

    const key = normalizeQuery(query);
    const cached = this.cache.get(key);
    if (cached) return { ok: true, results: cached, source: 'cache' };

    const primary = this.opts.primary && Date.now() >= this.quotaBlockedUntil ? this.opts.primary : null;
    if (primary) {
      try {
        const results = filterResults(await primary.search(query));
        this.cache.set(key, results);
        return { ok: true, results, source: primary.name };
      } catch (err) {
        if (err instanceof QuotaExceededError) {
          // Quota resets daily (Pacific midnight). Back off for an hour, then retry.
          this.quotaBlockedUntil = Date.now() + 60 * 60 * 1000;
          this.log('[search] WARNING: YouTube Data API quota exceeded; falling back to keyless search for 1 hour');
        } else {
          this.log(`[search] official provider failed (${(err as Error).message}); using fallback`);
        }
      }
    }

    try {
      const results = filterResults(await this.opts.fallback.search(query));
      this.cache.set(key, results);
      return { ok: true, results, source: this.opts.fallback.name };
    } catch (err) {
      this.log(`[search] fallback provider failed: ${(err as Error).message}`);
      return { ok: false, status: 502, error: 'Search is having a moment, try again' };
    }
  }

  private async byLink(videoId: string): Promise<SearchResponse> {
    const key = `id:${videoId}`;
    const cached = this.cache.get(key);
    if (cached) return { ok: true, results: cached, source: 'cache' };
    try {
      const hit = await this.lookup(videoId);
      if (!hit) return { ok: false, status: 404, error: "That video can't be played here, pick another" };
      this.cache.set(key, [hit]);
      return { ok: true, results: [hit], source: 'oembed' };
    } catch (err) {
      this.log(`[search] oEmbed failed: ${(err as Error).message}`);
      return { ok: false, status: 502, error: 'Search is having a moment, try again' };
    }
  }
}
