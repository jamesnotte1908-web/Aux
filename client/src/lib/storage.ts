const KEY_PLAYER = 'aux.playerId';
const KEY_ROOM = 'aux.room';
const KEY_NAME = 'aux.name';

function uuid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'p-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* private mode */
  }
}

let memoryPlayerId: string | null = null;

export function getPlayerId(): string {
  const existing = read(KEY_PLAYER) ?? memoryPlayerId;
  if (existing) return existing;
  const id = uuid();
  memoryPlayerId = id;
  write(KEY_PLAYER, id);
  return id;
}

export const storedRoom = {
  get: () => read(KEY_ROOM),
  set: (code: string | null) => write(KEY_ROOM, code),
};

export const storedName = {
  get: () => read(KEY_NAME),
  set: (name: string) => write(KEY_NAME, name),
};
