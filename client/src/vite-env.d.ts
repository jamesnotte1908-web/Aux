/// <reference types="vite/client" />
interface ImportMetaEnv {
  /** Game server origin for split deploys (e.g. Netlify client + Render server). Empty = same origin. */
  readonly VITE_SERVER_URL?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
