import type { SearchResult } from '@shared/types';
import { QuotaExceededError, SearchUnavailableError, type SearchProvider } from './types';

const API = 'https://www.googleapis.com/youtube/v3';

/** ISO-8601 duration (PT4M13S) to seconds. */
export function parseIsoDuration(iso: string): number | undefined {
  const m = iso.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!m) return undefined;
  const [, d, h, min, s] = m;
  return Number(d ?? 0) * 86400 + Number(h ?? 0) * 3600 + Number(min ?? 0) * 60 + Number(s ?? 0);
}

interface ApiError {
  error?: { errors?: { reason?: string }[]; message?: string };
}

async function call<T>(url: URL, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  const body = (await res.json().catch(() => ({}))) as T & ApiError;
  if (!res.ok) {
    const reasons = body.error?.errors?.map((e) => e.reason) ?? [];
    if (res.status === 403 && reasons.some((r) => r === 'quotaExceeded' || r === 'dailyLimitExceeded' || r === 'rateLimitExceeded')) {
      throw new QuotaExceededError();
    }
    // Never include the URL (it carries the key) in errors or logs.
    throw new SearchUnavailableError(`YouTube Data API error ${res.status}: ${reasons.join(',') || 'unknown'}`);
  }
  return body;
}

interface SearchListResponse {
  items?: { id?: { videoId?: string }; snippet?: { title?: string; channelTitle?: string; thumbnails?: Record<string, { url?: string }> } }[];
}
interface VideosListResponse {
  items?: { id: string; contentDetails?: { duration?: string }; status?: { embeddable?: boolean } }[];
}

export class OfficialYouTubeProvider implements SearchProvider {
  readonly name = 'youtube-data-api';
  constructor(private readonly apiKey: string) {}

  async search(query: string, signal?: AbortSignal): Promise<SearchResult[]> {
    const url = new URL(`${API}/search`);
    url.search = new URLSearchParams({
      part: 'snippet',
      type: 'video',
      videoEmbeddable: 'true',
      videoSyndicated: 'true',
      maxResults: '10',
      safeSearch: 'moderate',
      q: query,
      key: this.apiKey,
    }).toString();
    const list = await call<SearchListResponse>(url, signal);
    const base = (list.items ?? [])
      .filter((i) => i.id?.videoId)
      .map((i) => ({
        videoId: i.id!.videoId!,
        title: i.snippet?.title ?? '',
        channel: i.snippet?.channelTitle ?? '',
        thumbnail: `https://i.ytimg.com/vi/${i.id!.videoId!}/hqdefault.jpg`,
      }));
    if (base.length === 0) return [];

    const vurl = new URL(`${API}/videos`);
    vurl.search = new URLSearchParams({
      part: 'contentDetails,status',
      id: base.map((b) => b.videoId).join(','),
      key: this.apiKey,
    }).toString();
    const details = await call<VideosListResponse>(vurl, signal);
    const byId = new Map((details.items ?? []).map((d) => [d.id, d]));
    return base
      .filter((b) => byId.get(b.videoId)?.status?.embeddable !== false)
      .map((b) => {
        const iso = byId.get(b.videoId)?.contentDetails?.duration;
        return { ...b, durationSec: iso ? parseIsoDuration(iso) : undefined };
      });
  }
}
