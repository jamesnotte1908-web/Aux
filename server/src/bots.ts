import { randomName } from '@shared/engine/names';
import { BOT_SONGS } from './botSongs';
import type { Room } from './room';

let botCounter = 0;

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

/** Dev-only bots: fake players that pick songs and rate with human-like delays. */
export function addBot(room: Room): string {
  botCounter += 1;
  const id = `bot-${Date.now().toString(36)}-${botCounter}`;
  room.addPlayer(id, randomName(), true);
  return id;
}

export function driveBots(room: Room): void {
  const bots = [...room.players.values()].filter((p) => p.isBot && p.status !== 'left');
  if (bots.length === 0) return;

  if (room.phase === 'pick') {
    const roundNumber = room.roundNumber;
    for (const bot of bots) {
      if (!room.roundParticipants().includes(bot.id)) continue;
      setTimeout(() => {
        if (room.phase !== 'pick' || room.roundNumber !== roundNumber) return;
        const song = BOT_SONGS[Math.floor(Math.random() * BOT_SONGS.length)]!;
        const clip = room.settings.clipLength;
        const startSec = Math.floor(rand(20, Math.max(21, Math.min(120, song.durationSec - clip - 10))));
        room.submit(bot.id, {
          videoId: song.videoId,
          title: song.title,
          channel: song.channel,
          thumbnail: '',
          startSec,
          endSec: startSec + clip,
        });
      }, room.scaled(rand(3_000, 20_000)));
    }
  }

  if (room.phase === 'listen') {
    const listen = room.currentListen();
    if (!listen) return;
    for (const bot of bots) {
      if (bot.id === listen.authorId) continue;
      const delay = Math.max(0, listen.startsAt - Date.now()) + room.scaled(rand(2_000, 9_000));
      setTimeout(() => {
        const now = room.currentListen();
        if (!now || now.index !== listen.index || room.roundNumber === 0) return;
        room.rate(bot.id, listen.index, 1 + Math.floor(Math.random() * 5));
      }, delay);
    }
  }
}
