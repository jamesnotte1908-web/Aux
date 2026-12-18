import { useCallback, useEffect, useRef, useState } from 'react';
import type { ListenView } from '@shared/types';
import { serverNow } from './useServerClock';
import { PlayerState, useYouTubePlayer } from './useYouTubePlayer';

/**
 * Plays the current listen clip in sync with everyone else.
 * The server sends an absolute start time; we cue the clip, start it at that moment,
 * and correct drift once it is actually playing. If the browser blocks playback
 * (common on iOS without a direct tap), `needsTap` turns on.
 */
export function useSyncedPlayback(listen: ListenView, key: string) {
  const player = useYouTubePlayer();
  const { ready, load, play, pause, seek, currentTime } = player;
  const [needsTap, setNeedsTap] = useState(false);
  const [passthrough, setPassthrough] = useState(false);
  const stateRef = useRef(player.state);
  stateRef.current = player.state;
  const { song, startsAt } = listen;

  const expected = useCallback(
    () => song.startSec + Math.max(0, (serverNow() - startsAt) / 1000),
    [song.startSec, startsAt],
  );

  useEffect(() => {
    setNeedsTap(false);
    setPassthrough(false);
    if (!ready) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const delay = startsAt - serverNow();
    if (delay > 0) {
      load({ videoId: song.videoId, startSeconds: song.startSec, endSeconds: song.endSec, autoplay: false });
      timers.push(setTimeout(() => play(), delay));
    } else {
      const offset = expected();
      if (offset < song.endSec - 1) {
        load({ videoId: song.videoId, startSeconds: offset, endSeconds: song.endSec, autoplay: true });
      }
    }
    timers.push(
      setTimeout(() => {
        if (stateRef.current !== PlayerState.PLAYING && expected() < song.endSec - 1) setNeedsTap(true);
      }, Math.max(0, delay) + 1500),
    );
    // Hard stop at the end of the clip.
    const guard = setInterval(() => {
      if (stateRef.current === PlayerState.PLAYING && currentTime() >= song.endSec - 0.1) pause();
    }, 250);
    return () => {
      timers.forEach(clearTimeout);
      clearInterval(guard);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready]);

  // Once playing, correct drift and clear the tap prompt.
  useEffect(() => {
    if (player.state !== PlayerState.PLAYING || player.videoId !== song.videoId) return;
    setNeedsTap(false);
    setPassthrough(false);
    const want = expected();
    if (want >= song.endSec - 0.5) {
      pause();
      return;
    }
    if (Math.abs(currentTime() - want) > 1.5) seek(want);
  }, [player.state, player.videoId, song.videoId, song.endSec, expected, currentTime, seek, pause]);

  const tapToPlay = useCallback(() => {
    play();
    seek(expected());
    // If our button tap was not enough (iOS), let the next tap reach the video itself.
    setTimeout(() => {
      if (stateRef.current !== PlayerState.PLAYING) setPassthrough(true);
    }, 1200);
  }, [play, seek, expected]);

  return { needsTap, passthrough, tapToPlay };
}
