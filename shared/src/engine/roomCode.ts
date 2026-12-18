import { ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH } from '../constants';
import { defaultRng, type Rng } from './rng';

export function randomRoomCode(rng: Rng = defaultRng): string {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) {
    code += ROOM_CODE_ALPHABET[Math.floor(rng() * ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

/** Generate a code that is not already taken by a live room. */
export function generateRoomCode(isTaken: (code: string) => boolean, rng: Rng = defaultRng): string {
  for (let attempt = 0; attempt < 10_000; attempt++) {
    const code = randomRoomCode(rng);
    if (!isTaken(code)) return code;
  }
  throw new Error('Could not allocate a room code');
}

export function normalizeRoomCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z]/g, '').slice(0, ROOM_CODE_LENGTH);
}

export function isValidRoomCode(code: string): boolean {
  if (code.length !== ROOM_CODE_LENGTH) return false;
  return [...code].every((c) => ROOM_CODE_ALPHABET.includes(c));
}
