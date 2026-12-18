import { generateRoomCode } from '@shared/engine/roomCode';
import type { Settings } from '@shared/types';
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

  create(host: { id: string; name: string }, settings: Settings): Room {
    const code = generateRoomCode((c) => this.rooms.has(c));
    const room = new Room(code, host, settings, this.deps);
    this.rooms.set(code, room);
    return room;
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
