import type { SearchResult } from '@shared/types';
import { thumbnailFor } from '@shared/engine/youtube';

/** Title/channel for a single video id via YouTube oEmbed (no key needed). */
export async function lookupVideo(videoId: string, signal?: AbortSignal): Promise<SearchResult | null> {
  const target = `https://www.youtube.com/watch?v=${videoId}`;
  const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(target)}`, { signal });
  if (res.status === 401 || res.status === 403 || res.status === 404) return null; // private, removed or not embeddable
  if (!res.ok) throw new Error(`oEmbed error ${res.status}`);
  const data = (await res.json()) as { title?: string; author_name?: string };
  return {
    videoId,
    title: data.title ?? 'Untitled',
    channel: data.author_name ?? '',
    thumbnail: thumbnailFor(videoId),
  };
}
