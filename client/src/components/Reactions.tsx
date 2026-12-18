import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  REACTIONS,
  REACTION_BURST,
  REACTION_WINDOW_MS,
} from "@shared/constants";
import { useSocket } from "../hooks/useSocket";
import { cx } from "../lib/format";

interface Floater {
  id: number;
  emoji: string;
  x: number;
  dx: number;
  size: number;
  dur: number;
}

const MAX_ON_SCREEN = 36;
let nextId = 1;

/** Live reactions while a clip plays: a row of buttons, and emoji that float up for everyone. */
export function Reactions({ resetKey }: { resetKey: string }) {
  const { socket } = useSocket();
  const [floaters, setFloaters] = useState<Floater[]>([]);
  const sent = useRef<number[]>([]);

  const spawn = useCallback((r: number, mine: boolean) => {
    const emoji = REACTIONS[r];
    if (!emoji) return;
    const f: Floater = {
      id: nextId++,
      emoji,
      x: mine ? 40 + Math.random() * 20 : 14 + Math.random() * 72,
      dx: (Math.random() - 0.5) * 60,
      size: mine ? 46 : 30 + Math.random() * 14,
      dur: 2200 + Math.random() * 900,
    };
    setFloaters((list) => [...list.slice(-(MAX_ON_SCREEN - 1)), f]);
    setTimeout(
      () => setFloaters((list) => list.filter((x) => x.id !== f.id)),
      f.dur + 100,
    );
  }, []);

  useEffect(() => {
    const onReaction = (p: { r?: unknown }) => {
      if (typeof p?.r === "number") spawn(p.r, false);
    };
    socket.on("room:reaction", onReaction);
    return () => {
      socket.off("room:reaction", onReaction);
    };
  }, [socket, spawn]);

  // New song: clear the sky.
  useEffect(() => setFloaters([]), [resetKey]);

  const send = (r: number) => {
    const now = Date.now();
    sent.current = sent.current.filter((t) => now - t < REACTION_WINDOW_MS);
    if (sent.current.length >= REACTION_BURST) return;
    sent.current.push(now);
    socket.emit("reaction", { r });
    navigator.vibrate?.(8);
    spawn(r, true);
  };

  return (
    <>
      <div
        className="flex justify-center gap-2"
        role="group"
        aria-label="React to this song"
      >
        {REACTIONS.map((emoji, i) => (
          <button
            key={emoji}
            type="button"
            onClick={() => send(i)}
            aria-label={`React ${emoji}`}
            className={cx(
              "flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-white/[0.06] text-[24px] backdrop-blur-md",
              "transition-transform duration-100 select-none active:scale-125 active:bg-white/15",
            )}
          >
            <span aria-hidden="true">{emoji}</span>
          </button>
        ))}
      </div>
      {createPortal(
        // Portaled to <body> so it floats over the video player layer and is positioned against the viewport.
        <div
          className="pointer-events-none fixed inset-0 z-[65] overflow-hidden"
          aria-hidden="true"
        >
          {floaters.map((f) => (
            <span
              key={f.id}
              className="reaction-float absolute bottom-[170px] leading-none"
              style={
                {
                  left: `${f.x}%`,
                  fontSize: f.size,
                  animationDuration: `${f.dur}ms`,
                  "--dx": `${f.dx}px`,
                } as React.CSSProperties
              }
            >
              {f.emoji}
            </span>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}
