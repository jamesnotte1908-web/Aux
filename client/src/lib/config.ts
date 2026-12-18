/** Game server origin. Empty string means "same origin" (single-service deploy or Vite dev proxy). */
export const SERVER_URL = (import.meta.env.VITE_SERVER_URL ?? '').replace(/\/$/, '');

export function apiUrl(path: string): string {
  return `${SERVER_URL}${path}`;
}
