const VIDEO_ID = /^[\w-]{11}$/;

export function isValidVideoId(id: string): boolean {
  return VIDEO_ID.test(id);
}

export function thumbnailFor(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

/**
 * Extract a video id from YouTube URLs:
 * youtube.com/watch?v=, youtu.be/, music.youtube.com/watch?v=, youtube.com/shorts/, youtube.com/embed/
 */
export function parseYouTubeUrl(input: string): string | null {
  const text = input.trim();
  if (!/youtu\.?be|youtube\.com/i.test(text)) return null;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\.|^m\./, '').toLowerCase();
  let id: string | null = null;
  if (host === 'youtu.be') {
    id = url.pathname.split('/')[1] ?? null;
  } else if (host === 'youtube.com' || host === 'music.youtube.com') {
    if (url.pathname === '/watch') id = url.searchParams.get('v');
    else {
      const m = url.pathname.match(/^\/(shorts|embed|live|v)\/([\w-]{11})/);
      if (m) id = m[2] ?? null;
    }
  }
  return id && isValidVideoId(id) ? id : null;
}

export function looksLikeUrl(input: string): boolean {
  return /^(https?:\/\/|www\.)/i.test(input.trim()) || /\.(com|be|fm|app)\//i.test(input);
}

export function isUnsupportedMusicLink(input: string): boolean {
  return /spotify\.com|spotify:|soundcloud\.com|music\.apple\.com|deezer\.com|tidal\.com/i.test(input);
}

export function formatTime(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}
