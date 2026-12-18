import { createHash } from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import { normalizeRoomCode } from '@shared/engine/roomCode';
import { randomName, sanitizeName } from '@shared/engine/names';
import { QUICK_PLAY_SETTINGS, type Ack, type Settings } from '@shared/types';
import { MAX_PLAYERS } from '@shared/constants';
import type { ZodType } from 'zod';
import { addBot, removeBot } from './bots';
import { RateLimiter } from './search/cache';
import type { Room } from './room';
import type { RoomManager } from './rooms';
import {
  createSchema,
  joinSchema,
  kickSchema,
  quickSchema,
  rateSchema,
  reactSchema,
  settingsUpdateSchema,
  submitSchema,
  syncSchema,
} from './schemas';

interface SocketData {
  playerId?: string;
  code?: string;
}

type AnyAck = (res: Ack<Record<string, unknown>>) => void;

function safeAck(ack: unknown): AnyAck {
  return typeof ack === 'function' ? (ack as AnyAck) : () => {};
}

export function broadcastRoom(io: Server, room: Room): void {
  for (const player of room.players.values()) {
    if (player.isBot) continue;
    io.to(`player:${room.code}:${player.id}`).emit('room:state', room.snapshotFor(player.id));
  }
}

/**
 * The id a client keeps in localStorage is a secret: it proves who you are when you reconnect.
 * Everyone else only ever sees a one-way hash of it, so nobody can take over another player's seat.
 */
export function publicIdFor(secret: string): string {
  return 'p' + createHash('sha256').update(`aux-arena:${secret}`).digest('base64url').slice(0, 15);
}

export function registerSockets(io: Server, manager: RoomManager, _opts: { devTools: boolean }): void {
  // Abuse guard: room creation / join attempts per client address.
  const createLimiter = new RateLimiter(10, 60_000);
  const joinLimiter = new RateLimiter(60, 60_000);

  io.on('connection', (socket: Socket) => {
    const data = socket.data as SocketData;
    const ip = (socket.handshake.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim() || socket.handshake.address;

    const attach = (room: Room, playerId: string) => {
      if (data.code && data.playerId && (data.code !== room.code || data.playerId !== playerId)) {
        // Moving to another room: don't leave a "connected" ghost behind in the old one.
        const oldName = `player:${data.code}:${data.playerId}`;
        socket.leave(oldName);
        const stillThere = io.sockets.adapter.rooms.get(oldName)?.size ?? 0;
        if (stillThere === 0) manager.get(data.code)?.disconnect(data.playerId);
      }
      data.code = room.code;
      data.playerId = playerId;
      socket.join(`player:${room.code}:${playerId}`);
      socket.emit('room:state', room.snapshotFor(playerId));
    };

    const current = (): { room: Room; playerId: string } | null => {
      if (!data.code || !data.playerId) return null;
      const room = manager.get(data.code);
      const player = room?.players.get(data.playerId);
      // Players who left or were kicked can't act through a socket that is still open.
      if (!room || !player || player.status === 'left' || room.banned.has(data.playerId)) return null;
      return { room, playerId: data.playerId };
    };

    /** Wrap a handler with payload validation and membership checks. */
    function on<T>(
      event: string,
      schema: ZodType<T> | null,
      handler: (ctx: { room: Room; playerId: string }, payload: T) => string | null | void,
    ) {
      socket.on(event, (payload: unknown, ack?: unknown) => {
        const reply = safeAck(ack);
        const ctx = current();
        if (!ctx) return reply({ ok: false, error: "You're not in a room" });
        let parsed = payload as T;
        if (schema) {
          const res = schema.safeParse(payload ?? {});
          if (!res.success) return reply({ ok: false, error: res.error.issues[0]?.message ?? 'Invalid request' });
          parsed = res.data;
        }
        try {
          const err = handler(ctx, parsed);
          if (err) return reply({ ok: false, error: err });
          reply({ ok: true });
        } catch (e) {
          console.error(`[socket] ${event} failed`, e);
          reply({ ok: false, error: 'Something went wrong' });
        }
      });
    }

    socket.on('time:sync', (payload: unknown, ack?: unknown) => {
      const res = syncSchema.safeParse(payload);
      safeAck(ack)({ ok: true, clientTime: res.success ? res.data.clientTime : 0, serverNow: Date.now() });
    });

    socket.on('room:create', (payload: unknown, ack?: unknown) => {
      const reply = safeAck(ack);
      if (!createLimiter.allow(ip)) return reply({ ok: false, error: 'Too many new rooms, wait a minute' });
      const res = createSchema.safeParse(payload);
      if (!res.success) return reply({ ok: false, error: res.error.issues[0]?.message ?? 'Invalid settings' });
      const name = sanitizeName(res.data.name) || randomName();
      const id = publicIdFor(res.data.playerId);
      const room = manager.create({ id, name }, res.data.settings as Settings, { isPublic: res.data.isPublic });
      for (let i = 0; i < (res.data.bots ?? 0) && room.present().length < MAX_PLAYERS; i++) addBot(room);
      attach(room, id);
      reply({ ok: true, code: room.code });
    });

    socket.on('room:join', (payload: unknown, ack?: unknown) => {
      const reply = safeAck(ack);
      if (!joinLimiter.allow(ip)) return reply({ ok: false, error: 'Too many attempts, wait a minute' });
      const res = joinSchema.safeParse(payload);
      if (!res.success) return reply({ ok: false, error: 'Invalid join request' });
      const code = normalizeRoomCode(res.data.code);
      const room = manager.get(code);
      if (!room) return reply({ ok: false, error: `Room ${code || res.data.code} doesn't exist (or has ended)`, reason: 'not_found' });
      const name = res.data.name !== undefined ? sanitizeName(res.data.name) || randomName() : null;
      const id = publicIdFor(res.data.playerId);
      const result = room.join(id, name);
      if ('error' in result) return reply({ ok: false, error: result.error, reason: result.reason ?? 'refused' });
      attach(room, id);
      reply({ ok: true, code: room.code, rejoined: result.rejoined });
    });

    // Quick play: drop into an open public room, or open a new one others will be matched into.
    socket.on('room:quick', (payload: unknown, ack?: unknown) => {
      const reply = safeAck(ack);
      if (!joinLimiter.allow(ip)) return reply({ ok: false, error: 'Too many attempts, wait a minute' });
      const res = quickSchema.safeParse(payload);
      if (!res.success) return reply({ ok: false, error: 'Invalid request' });
      const name = sanitizeName(res.data.name ?? '') || randomName();
      const id = publicIdFor(res.data.playerId);
      let room = manager.findPublic(id);
      if (room) {
        const result = room.join(id, name);
        if ('error' in result) room = null;
      }
      if (!room) {
        if (!createLimiter.allow(ip)) return reply({ ok: false, error: 'Too many new rooms, wait a minute' });
        room = manager.create({ id, name }, { ...QUICK_PLAY_SETTINGS }, { isPublic: true });
      }
      attach(room, id);
      reply({ ok: true, code: room.code });
    });

    on('room:settings', settingsUpdateSchema, ({ room, playerId }, p) => room.updateSettings(playerId, p.settings as Settings));
    on('game:start', null, ({ room, playerId }) => room.start(playerId));
    on('prompt:skip', null, ({ room, playerId }) => room.voteSkip(playerId));
    on('song:submit', submitSchema, ({ room, playerId }, p) => room.submit(playerId, p));
    on('rating:set', rateSchema, ({ room, playerId }, p) => room.rate(playerId, p.index, p.value));
    on('reaction', reactSchema, ({ room, playerId }, p) => room.react(playerId, p.r));
    on('player:kick', kickSchema, ({ room, playerId }, p) => room.voteKick(playerId, p.targetId));
    on('game:playAgain', null, ({ room, playerId }) => room.playAgain(playerId));
    on('room:leave', null, ({ room, playerId }) => {
      socket.leave(`player:${room.code}:${playerId}`);
      data.code = undefined;
      data.playerId = undefined;
      room.removePlayer(playerId);
    });
    on('bot:add', null, ({ room, playerId }) => {
      if (playerId !== room.hostId) return 'Only the host can add bots';
      if (room.phase !== 'lobby') return 'Bots can only join in the lobby';
      if (room.present().length >= MAX_PLAYERS) return 'Room is full';
      addBot(room);
      return null;
    });
    on('bot:remove', null, ({ room, playerId }) => {
      if (playerId !== room.hostId) return 'Only the host can remove bots';
      if (room.phase !== 'lobby') return 'Bots can only leave in the lobby';
      if (!removeBot(room)) return 'No bots to remove';
      return null;
    });

    socket.on('disconnect', () => {
      const ctx = current();
      if (!ctx) return;
      // Only mark disconnected if no other socket for this player is still connected.
      const roomName = `player:${ctx.room.code}:${ctx.playerId}`;
      const others = io.sockets.adapter.rooms.get(roomName);
      if (others && others.size > 0) return;
      ctx.room.disconnect(ctx.playerId);
    });
  });
}
