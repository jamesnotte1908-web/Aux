export interface ServerConfig {
  port: number;
  youtubeApiKey: string | null;
  devTools: boolean;
  /** Multiplies every game timer. 1 in production; tiny in simulations. */
  timeScale: number;
  /** Comma-separated allowed origins for a split (Netlify + server) deploy. "*" allows all. */
  corsOrigin: string;
  /** Serve canned search results (offline testing / screenshots). */
  searchMock: boolean;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  return {
    port: Number(env.PORT) || 3001,
    youtubeApiKey: env.YOUTUBE_API_KEY?.trim() || null,
    devTools: env.DEV_TOOLS === 'true',
    timeScale: Number(env.TIME_SCALE) > 0 ? Number(env.TIME_SCALE) : 1,
    corsOrigin: env.CORS_ORIGIN?.trim() || '*',
    searchMock: env.SEARCH_MOCK === 'true',
  };
}
