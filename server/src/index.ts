import { APP_NAME } from '@shared/constants';
import { createApp } from './app';
import { loadConfig } from './config';
import { startKeepAwake } from './keepAwake';

const config = loadConfig();
const app = createApp(config);
const port = await app.listen(config.port);
console.log(
  `[${APP_NAME}] server listening on :${port} | search: ${config.searchMock ? 'mock' : config.youtubeApiKey ? 'YouTube Data API (+ keyless fallback)' : 'keyless'} | dev tools: ${config.devTools ? 'on' : 'off'}`,
);

startKeepAwake();

for (const sig of ['SIGINT', 'SIGTERM'] as const) {
  process.on(sig, () => {
    app.close().finally(() => process.exit(0));
  });
}
