import type { Song, SubmissionTypeId } from '../types';
import { isValidVideoId, thumbnailFor } from './youtube';

export type ValidationResult<T> = { ok: true; value: T } | { ok: false; error: string };

/**
 * A submission type turns a raw client payload into a validated entry.
 * The MVP ships one (YouTube clips); GIFs, images etc. implement the same shape later.
 */
export interface SubmissionType<T> {
  id: SubmissionTypeId;
  validate(raw: unknown, ctx: { clipLength: number }): ValidationResult<T>;
}

function cleanText(value: unknown, max: number): string {
  if (typeof value !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

export const youtubeClipSubmission: SubmissionType<Song> = {
  id: 'youtube',
  validate(raw, { clipLength }) {
    if (typeof raw !== 'object' || raw === null) return { ok: false, error: 'Invalid submission' };
    const r = raw as Record<string, unknown>;
    const videoId = typeof r.videoId === 'string' ? r.videoId : '';
    if (!isValidVideoId(videoId)) return { ok: false, error: 'Invalid video' };
    const startSec = Number(r.startSec);
    const endSec = Number(r.endSec);
    if (!Number.isFinite(startSec) || !Number.isFinite(endSec)) return { ok: false, error: 'Invalid clip times' };
    if (startSec < 0) return { ok: false, error: 'Clip cannot start before the song' };
    if (Math.abs(endSec - startSec - clipLength) > 1) {
      return { ok: false, error: `Clip must be ${clipLength} seconds` };
    }
    const title = decodeEntities(cleanText(r.title, 140)) || 'Untitled';
    const channel = decodeEntities(cleanText(r.channel, 80)) || 'Unknown artist';
    return {
      ok: true,
      value: {
        videoId,
        title,
        channel,
        // Never trust a client-supplied image URL; derive it from the id.
        thumbnail: thumbnailFor(videoId),
        startSec: Math.round(startSec * 10) / 10,
        endSec: Math.round(endSec * 10) / 10,
      },
    };
  },
};

export const SUBMISSION_TYPES = { youtube: youtubeClipSubmission } as const;
