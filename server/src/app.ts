import { existsSync } from 'node:fs';
import { createServer as createHttpServer, type Server as HttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import express from 'express';
import { Server } from 'socket.io';
import { driveBots } from './bots';
import type { ServerConfig } from './config';
import { RoomManager } from './rooms';
import { RateLimiter } from './search/cache';
import { KeylessYouTubeProvider } from './search/keyless';
import { MockProvider } from './search/mock';
import { OfficialYouTubeProvider } from './search/official';
import { SearchService } from './search/service';
import { broadcastRoom, registerSockets } from './sockets';
import { keepAwakeStatus } from './keepAwake';

export interface AppHandle {
  http: HttpServer;
  io: Server;
  manager: RoomManager;
  listen(port: number): Promise<number>;
  close(): Promise<void>;
}

function originOption(cors: string): string[] | boolean {
  if (cors === '*') return true;
  return cors.split(',').map((o) => o.trim()).filter(Boolean);
}

export function createApp(config: ServerConfig): AppHandle {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const allowed = originOption(config.corsOrigin);
  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (allowed === true) res.setHeader('Access-Control-Allow-Origin', '*');
    else if (origin && Array.isArray(allowed) && allowed.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Methods', 'GET');
      res.status(204).end();
      return;
    }
    next();
  });

  const search = new SearchService({
    primary: config.searchMock ? null : config.youtubeApiKey ? new OfficialYouTubeProvider(config.youtubeApiKey) : null,
    fallback: config.searchMock ? new MockProvider() : new KeylessYouTubeProvider(),
    lookup: config.searchMock
      ? async (id) => ({ videoId: id, title: 'Pasted video', channel: 'YouTube', thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` })
      : undefined,
  });
  const limiter = new RateLimiter(30, 60 * 1000);

  app.get('/api/health', (_req, res) => {
    res.set('Cache-Control', 'no-store').json({ ok: true, rooms: manager.rooms.size, uptimeSec: Math.round(process.uptime()), keepAwake: keepAwakeStatus });
  });

  app.get('/api/public', (_req, res) => {
    res.set('Cache-Control', 'no-store').json(manager.publicStats());
  });

  app.get('/api/search', async (req, res) => {
    const ip = req.ip ?? 'unknown';
    if (!limiter.allow(ip)) {
      res.status(429).json({ error: 'Slow down a little, then search again' });
      return;
    }
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const out = await search.search(q);
    if (out.ok) res.json({ results: out.results });
    else res.status(out.status).json({ error: out.error });
  });

  // Serve the built client when it exists (single-service deploy).
  const here = path.dirname(fileURLToPath(import.meta.url));
  const clientDist = [path.resolve(here, '../../client/dist'), path.resolve(process.cwd(), 'client/dist')].find((p) =>
    existsSync(path.join(p, 'index.html')),
  );
  if (clientDist) {
    app.use(express.static(clientDist, { index: false, maxAge: '1h' }));
    app.get(/^\/(?!api\/|socket\.io\/).*/, (_req, res) => {
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  const http = createHttpServer(app);
  const io = new Server(http, {
    cors: { origin: allowed },
    pingInterval: 10_000,
    pingTimeout: 8_000,
  });

  const manager: RoomManager = new RoomManager({
    timeScale: config.timeScale,
    devTools: config.devTools,
    onChange: (room) => broadcastRoom(io, room),
    onKick: (room, playerId) => {
      io.to(`player:${room.code}:${playerId}`).emit('room:kicked', { code: room.code });
      io.in(`player:${room.code}:${playerId}`).socketsLeave(`player:${room.code}:${playerId}`);
    },
    onPhase: driveBots,
    onReaction: (room, fromId, r) => {
      // Anonymous on purpose: reactions must not give away whose song is playing.
      for (const p of room.players.values()) {
        if (p.isBot || p.id === fromId || !p.connected) continue;
        io.to(`player:${room.code}:${p.id}`).emit('room:reaction', { r });
      }
    },
  });
  registerSockets(io, manager, { devTools: config.devTools });

  return {
    http,
    io,
    manager,
    listen: (port) =>
      new Promise((resolve) => {
        http.listen(port, () => {
          const addr = http.address();
          resolve(typeof addr === 'object' && addr ? addr.port : port);
        });
      }),
    close: async () => {
      manager.close();
      await new Promise<void>((resolve) => io.close(() => resolve()));
    },
  };
}
