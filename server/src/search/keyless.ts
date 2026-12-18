import type { SearchResult } from '@shared/types';
import { thumbnailFor } from '@shared/engine/youtube';
import { SearchUnavailableError, type SearchProvider } from './types';

/**
 * Keyless fallback: reads YouTube's public results page and pulls the video entries
 * out of its embedded `ytInitialData` JSON. Best-effort by nature (YouTube can change
 * the page), so it is defensive: any entry that does not look right is skipped
 * rather than failing the whole search.
 */

type Json = Record<string, unknown>;

const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

function text(node: unknown): string {
  if (!isObj(node)) return '';
  if (typeof node.simpleText === 'string') return node.simpleText;
  if (Array.isArray(node.runs)) return node.runs.map((r) => (isObj(r) && typeof r.text === 'string' ? r.text : '')).join('');
  return '';
}

export function parseDuration(label: string): number | undefined {
  const parts = label.split(':').map((p) => Number(p));
  if (parts.length === 0 || parts.some((n) => !Number.isFinite(n))) return undefined;
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}

/** Depth-first collect every `videoRenderer` object in the page data. */
function collectVideoRenderers(root: unknown, out: Json[] = [], depth = 0): Json[] {
  if (depth > 40) return out;
  if (Array.isArray(root)) {
    for (const item of root) collectVideoRenderers(item, out, depth + 1);
  } else if (isObj(root)) {
    for (const [key, value] of Object.entries(root)) {
      if (key === 'videoRenderer' && isObj(value)) out.push(value);
      else if (typeof value === 'object') collectVideoRenderers(value, out, depth + 1);
    }
  }
  return out;
}

export function extractInitialData(html: string): unknown {
  const marker = html.match(/(?:var\s+ytInitialData|window\[["']ytInitialData["']\])\s*=\s*/);
  if (!marker || marker.index === undefined) return null;
  const start = marker.index + marker[0].length;
  // Scan to the matching closing brace, respecting strings.
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < html.length; i++) {
    const c = html[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (c === '\\') escaped = true;
      else if (c === '"') inString = false;
      continue;
    }
    if (c === '"') inString = true;
    else if (c === '{') depth++;
    else if (c === '}') {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

export function parseResultsPage(html: string, limit = 10): SearchResult[] {
  const data = extractInitialData(html);
  if (!data) throw new SearchUnavailableError('could not read YouTube results page');
  const seen = new Set<string>();
  const results: SearchResult[] = [];
  for (const v of collectVideoRenderers(data)) {
    const videoId = typeof v.videoId === 'string' ? v.videoId : '';
    if (!/^[\w-]{11}$/.test(videoId) || seen.has(videoId)) continue;
    const lengthLabel = text(v.lengthText);
    // No length usually means a live stream or upcoming premiere: skip.
    if (!lengthLabel) continue;
    seen.add(videoId);
    results.push({
      videoId,
      title: text(v.title) || 'Untitled',
      channel: text(v.ownerText) || text(v.longBylineText) || text(v.shortBylineText),
      thumbnail: thumbnailFor(videoId),
      durationSec: parseDuration(lengthLabel),
    });
    if (results.length >= limit) break;
  }
  return results;
}

export class KeylessYouTubeProvider implements SearchProvider {
  readonly name = 'youtube-web';

  async search(query: string, signal?: AbortSignal): Promise<SearchResult[]> {
    // sp=EgIQAQ%3D%3D restricts results to videos.
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=EgIQAQ%253D%253D&hl=en&gl=US`;
    let html: string;
    try {
      const res = await fetch(url, {
        signal: signal ?? AbortSignal.timeout(8000),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
          'Accept-Language': 'en-US,en;q=0.9',
          // Skip the EU consent interstitial.
          Cookie: 'SOCS=CAI; CONSENT=YES+1',
        },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      html = await res.text();
    } catch (err) {
      throw new SearchUnavailableError(`keyless search failed: ${(err as Error).message}`);
    }
    return parseResultsPage(html, 10);
  }
}
