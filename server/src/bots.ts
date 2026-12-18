import { randomName } from '@shared/engine/names';
import { BOT_SONGS, type BotSong } from './botSongs';
import type { Room } from './room';

let botCounter = 0;

/** Songs each room's bots have already played this game, so they don't repeat themselves. */
const playedByRoom = new WeakMap<Room, { round: number; ids: Set<string> }>();

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function randomItem<T>(list: T[]): T | undefined {
  return list[Math.floor(Math.random() * list.length)];
}

/** Bots: fake players that pick vibe-appropriate songs and rate with human-like delays. */
export function addBot(room: Room): string {
  botCounter += 1;
  const id = `bot-${Date.now().toString(36)}-${botCounter}`;
  room.addPlayer(id, randomName(), true);
  return id;
}

/** Remove the most recently added bot. Returns false when there is none. */
export function removeBot(room: Room): boolean {
  const bots = room.present().filter((p) => p.isBot);
  const last = bots.sort((a, b) => b.joinedAt - a.joinedAt)[0];
  if (!last) return false;
  room.removePlayer(last.id);
  return true;
}

/** Pick a song for this round: matching the vibe, not already picked this round, not played earlier. */
export function chooseBotSong(room: Room): BotSong {
  const r = room.round;
  let entry = playedByRoom.get(room);
  // A lower round number than last time means a new game started: forget old picks.
  if (!entry || room.roundNumber < entry.round) {
    entry = { round: room.roundNumber, ids: new Set() };
    playedByRoom.set(room, entry);
  }
  entry.round = room.roundNumber;
  const played = entry.ids;
  const takenNow = new Set([...(r?.submissions.values() ?? [])].map((s) => s.videoId));
  const fresh = BOT_SONGS.filter((s) => !takenNow.has(s.videoId) && !played.has(s.videoId));
  const pool = fresh.length > 0 ? fresh : BOT_SONGS.filter((s) => !takenNow.has(s.videoId));
  const onVibe = r ? pool.filter((s) => s.vibes.includes(r.vibe)) : [];
  // Mostly stay on vibe, sometimes go rogue like a real player would.
  const song = (onVibe.length > 0 && Math.random() < 0.85 ? randomItem(onVibe) : randomItem(pool)) ?? BOT_SONGS[0]!;
  played.add(song.videoId);
  return song;
}

/** A plausible rating: mostly 3-4, on-vibe songs score a little higher. */
export function botRating(onVibe: boolean): number {
  const base = onVibe ? [3, 4, 4, 5, 5] : [1, 2, 3, 3, 4];
  return randomItem(base) ?? 3;
}

/** Reactions (indexes into REACTIONS) a bot throws for a song it rates `rating`. Often none. */
export function botReactions(rating: number): number[] {
  if (Math.random() < 0.3) return [];
  const pool = rating >= 5 ? [0, 0, 1, 2] : rating >= 4 ? [0, 1, 2] : rating === 3 ? [3, 1] : [4, 4, 5, 3];
  const count = Math.random() < 0.3 ? 2 : 1;
  return Array.from({ length: count }, () => randomItem(pool) ?? 0);
}

export function driveBots(room: Room): void {
  const bots = room.present().filter((p) => p.isBot);
  if (bots.length === 0) return;

  if (room.phase === 'pick') {
    const roundNumber = room.roundNumber;
    for (const bot of bots) {
      if (!room.roundParticipants().includes(bot.id)) continue;
      setTimeout(() => {
        if (room.phase !== 'pick' || room.roundNumber !== roundNumber) return;
        if (room.players.get(bot.id)?.status === 'left') return;
        const song = chooseBotSong(room);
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
      }, room.scaled(rand(4_000, 18_000)));
    }
  }

  if (room.phase === 'listen') {
    const listen = room.currentListen();
    const r = room.round;
    if (!listen || !r) return;
    const songId = r.submissions.get(listen.authorId)?.videoId;
    const onVibe = BOT_SONGS.find((s) => s.videoId === songId)?.vibes.includes(r.vibe) ?? Math.random() < 0.6;
    const lead = Math.max(0, listen.startsAt - Date.now());
    const clipMs = room.scaled(room.settings.clipLength * 1000);
    const stillPlaying = () => {
      const now = room.currentListen();
      return !!now && now.index === listen.index && room.roundNumber !== 0;
    };
    for (const bot of bots) {
      const rating = botRating(onVibe);
      // Bots throw a reaction now and then, matching how they feel about the song.
      for (const r of botReactions(bot.id === listen.authorId ? 5 : rating)) {
        setTimeout(() => stillPlaying() && room.react(bot.id, r), lead + rand(clipMs * 0.15, clipMs * 0.85));
      }
      if (bot.id === listen.authorId) continue;
      setTimeout(() => {
        if (stillPlaying()) room.rate(bot.id, listen.index, rating);
      }, lead + room.scaled(rand(2_000, 9_000)));
    }
  }
}
