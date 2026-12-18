import { generateRoomCode } from '@shared/engine/roomCode';
import type { Settings } from '@shared/types';
import { MAX_PLAYERS } from '@shared/constants';
import { Room, type RoomDeps } from './room';

const EMPTY_TTL = 10 * 60 * 1000;
const IDLE_TTL = 2 * 60 * 60 * 1000;

export class RoomManager {
  readonly rooms = new Map<string, Room>();
  private sweeper: NodeJS.Timeout;

  constructor(private readonly deps: Omit<RoomDeps, 'rng' | 'now'>) {
    this.sweeper = setInterval(() => this.sweep(), 60 * 1000);
    this.sweeper.unref();
  }

  create(host: { id: string; name: string }, settings: Settings, opts: { isPublic?: boolean } = {}): Room {
    const code = generateRoomCode((c) => this.rooms.has(c));
    const room = new Room(code, host, settings, this.deps);
    room.isPublic = !!opts.isPublic;
    this.rooms.set(code, room);
    return room;
  }

  /**
   * Quick play: the best open public room for this player, or null. Prefers lobbies over finished games,
   * then the fullest (so randoms end up together rather than spread one per room), then the oldest.
   */
  findPublic(playerId: string): Room | null {
    let best: { room: Room; score: number } | null = null;
    for (const room of this.rooms.values()) {
      if (!room.isPublic || room.isInGame() || room.banned.has(playerId)) continue;
      const present = room.present();
      if (present.length >= MAX_PLAYERS) continue;
      const humans = room.connectedPresent().filter((p) => !p.isBot).length;
      if (humans === 0) continue;
      const score = (room.phase === 'lobby' ? 1000 : 0) + humans * 10 - room.lastActivity / 1e13;
      if (!best || score > best.score) best = { room, score };
    }
    return best?.room ?? null;
  }

  /** Numbers for the home screen: people in public rooms right now and how many rooms are open. */
  publicStats(): { playersOnline: number; openRooms: number } {
    let playersOnline = 0;
    let openRooms = 0;
    for (const room of this.rooms.values()) {
      const humans = room.connectedPresent().filter((p) => !p.isBot).length;
      playersOnline += humans;
      if (room.isPublic && !room.isInGame() && humans > 0 && room.present().length < MAX_PLAYERS) openRooms += 1;
    }
    return { playersOnline, openRooms };
  }

  get(code: string): Room | undefined {
    return this.rooms.get(code);
  }

  delete(code: string): void {
    this.rooms.get(code)?.destroy();
    this.rooms.delete(code);
  }

  sweep(now = Date.now()): void {
    for (const [code, room] of this.rooms) {
      const empty = room.emptySince !== null && now - room.emptySince > EMPTY_TTL;
      const idle = now - room.lastActivity > IDLE_TTL;
      if (empty || idle) this.delete(code);
    }
  }

  close(): void {
    clearInterval(this.sweeper);
    for (const code of [...this.rooms.keys()]) this.delete(code);
  }
}
