# Aux Arena

A free, no-login, mobile-first multiplayer party game. Players join a room with a 4-letter code, get a prompt, each pick a YouTube clip, rate everyone else's picks 1-5, and a winner is crowned. While a clip plays, anyone can throw live reactions (🔥 🕺 😍 😭 💀 🤢) that float up on everyone's screen, anonymously, so they never give away whose song it is. **Quick play** on the home screen drops you into an open public lobby with randoms (or opens one others get matched into); public lobbies start on their own 30s after a second person joins, fill empty seats with bots, and roll into the next game after the results. Hosts can also open their own lobby to randoms.

The product name lives in one constant: `APP_NAME` in `shared/src/constants.ts`.

## Quick start

```bash
npm install
npm run dev          # client on http://localhost:5173, server on :3001 (dev tools on)
```

Open http://localhost:5173 on your computer, or `http://<your-LAN-IP>:5173` on your phone (same Wi-Fi). The host can add bots (on the Host screen or in the lobby), so you can play a full game solo or fill out a small group. Bots pick songs that roughly match the round's vibe and rate like players. In dev, `DEV_TOOLS` also lets you start with fewer than 3 players.

```bash
npm run build && npm start   # production build, everything served on one port (default 3001)
npm test                     # unit tests (engine, search, room rules)
npm run lint:prompts         # prompt library checks
npm run simulate             # headless 6-player Knockout + Classic games over real sockets
npm run typecheck            # strict TypeScript across shared/server/client/scripts
```

Browser checks (Playwright, Chromium):

```bash
PORT=3101 SEARCH_MOCK=true npm start &
node scripts/e2e/screenshots.mjs http://localhost:3101   # full game at 390x844, saves screenshots/ (YouTube stubbed)
PORT=3102 npm start &
node scripts/e2e/youtube-real.mjs http://localhost:3102  # real search + real IFrame player clip check
```

Requires Node 22.12+ (Node 20 reached end of life in April 2026, and the current Vite/Vitest releases need 22).

## Environment variables

| Variable | Where | Default | Purpose |
| --- | --- | --- | --- |
| `PORT` | server | `3001` | HTTP + WebSocket port |
| `YOUTUBE_API_KEY` | server | unset | Optional. Enables the official YouTube Data API search. Without it, search uses the keyless fallback. Never sent to the client. |
| `DEV_TOOLS` | server | `false` (`true` under `npm run dev`) | Allows starting with fewer than 3 players (bots are always available) |
| `CORS_ORIGIN` | server | `*` | For split deploys: comma-separated client origins allowed to connect, e.g. `https://aux-arena.netlify.app` |
| `SEARCH_MOCK` | server | `false` | Serve canned search results (offline testing) |
| `TIME_SCALE` | server | `1` | Multiplies all game timers (used by the simulation) |
| `VITE_SERVER_URL` | client build | empty | Origin of the game server when the client is hosted elsewhere (Netlify). Empty = same origin. |

## Deploying

The game needs a long-running Node process: Socket.IO keeps a WebSocket open to every player and the server runs all game timers in memory. **Netlify cannot run that part** (it only hosts static files and short-lived functions), so there are two options.

### Option A (recommended for Netlify): client on Netlify, server on Render

1. **Server on Render** (free tier works): New > Blueprint, point it at this repo. `render.yaml` builds the `Dockerfile` and health-checks `/api/health`. Set `CORS_ORIGIN` to your Netlify URL (for example `https://aux-arena.netlify.app`) and optionally `YOUTUBE_API_KEY`. Note the service URL, e.g. `https://aux-arena.onrender.com`.
2. **Client on Netlify**: Add new site > Import from Git, pick this repo. `netlify.toml` already sets the build command (`npm ci && npm run build:client`), publish dir (`client/dist`), Node 22 and the SPA redirect for `/lobby/CODE` links. Under Site configuration > Environment variables, set `VITE_SERVER_URL` to the Render URL, then redeploy.

Render's free tier sleeps after ~15 minutes idle, so the server keeps itself awake: every 10 minutes it requests its own `/api/health` through its public URL (`RENDER_EXTERNAL_URL`, which Render sets; `KEEP_AWAKE_URL` overrides it on other hosts, `KEEP_AWAKE=false` turns it off). One always-on service fits inside Render's 750 free hours a month. Rooms live in memory, so a restart or redeploy ends games in progress. Run a single instance (no horizontal scaling) because room state is not shared between instances.

### Option B: one service (Render or Fly.io), no Netlify

The Docker image serves the API, WebSockets and the built client on one port.

```bash
docker build -t aux-arena .
docker run -p 3001:3001 -e YOUTUBE_API_KEY=... aux-arena
```

Fly.io: `fly launch` (detects the Dockerfile; set internal port 3001), then `fly secrets set YOUTUBE_API_KEY=...` and `fly deploy`.

## How it works

```
shared/   types, constants, pure game engine (scoring, knockout, prompts, codes), prompts.json
server/   Express + Socket.IO; Room = authoritative state + timers; YouTube search providers
client/   Vite + React + Tailwind; screens/, components/, hooks/
scripts/  simulate.ts (headless games), lint-prompts.ts, e2e/screenshots.mjs (Playwright)
```

- The server is authoritative. Every phase has a server `setTimeout`; clients get an absolute `phaseEndsAt` and render countdowns from it, corrected by a ping/pong clock-offset estimate taken on connect.
- After every change, each client receives a full per-client `room:state` snapshot. Snapshots never include who submitted which song until RESULTS, never include other players' individual ratings, and do include the viewer's own submission and rating.
- Every socket event is validated with zod (payload shape) and by the Room (phase, membership, host rights).
- The engine is pure and unit tested. `judgingMode` and `submissionType` are separate pluggable interfaces (`shared/src/engine/judging.ts`, `submission.ts`) so new judging modes or GIF/image submissions slot in without touching the room loop.
- Players keep a secret `playerId` and the room code in `localStorage`; a refresh or reconnect rejoins the same seat. Other players only ever see a one-way hash of that id, so nobody can take over someone else's seat. Mid-game, a player who closes the page or reloads keeps their seat until the game ends, and opening the site again takes them straight back in; in the lobby a seat is held for 90 seconds. If they drop during picks after everyone else has picked, picks stay open 15 more seconds for them. Empty rooms are deleted after 10 minutes, idle rooms after 2 hours.

### Rules implemented

- Song score = average of received ratings, rounded to 2 decimals; no submission = 0.
- Classic: sum of round scores after 3/5/8/10 rounds; equal totals are co-winners.
- Knockout: lowest 1 is cut with 7 or fewer active players, lowest 2 with 8+. Anyone tied at the cut-off goes too. If that would eliminate everyone, those tied play a sudden-death round (everyone else still rates); a tied sudden death is decided on total score, then co-winners. Final two: higher score wins.
- Eliminated players and non-submitters keep listening and rating as spectators.
- Fewer than 2 players left mid-game ends the game with current standings.

### YouTube

- Playback uses only the official IFrame Player API, one persistent player per client that stays visible while playing. No audio is downloaded or proxied.
- Search goes through the server (`GET /api/search?q=`): official Data API v3 when `YOUTUBE_API_KEY` is set, otherwise (or when quota runs out) a keyless fallback that reads YouTube's public results page (`server/src/search/keyless.ts`, no dependency). Results are cached (LRU, 500 entries, 10 min) and rate-limited (30/min per IP). Pasted YouTube links resolve via oEmbed.

## Known limitations

- **Search quota**: `search.list` costs 100 units of the default 10,000/day quota, so about 100 uncached searches a day per key. When the quota runs out the server logs a warning and falls back to keyless search for an hour. The keyless fallback parses YouTube's results page; it is defensive (bad entries are skipped), but it can break if YouTube changes that page, and heavy use from one server IP can get throttled. Set `YOUTUBE_API_KEY` for anything beyond casual use.
- **iOS audio**: iOS Safari only plays sound after a tap. The first ordinary tap on the page (Join, Create lobby, a name field) quietly unlocks audio, so there is no separate sound button; if a clip still does not start within ~1.5s, the rate screen shows "Tap to play" and syncs to the right offset. On some iOS versions the tap has to land on the video itself; the overlay then says so and lets the tap through.
- Clip sync across phones is typically within about a second; it depends on each phone's buffering.
- Some videos (mostly label music videos) block embedding; the clip picker detects this and asks for another pick.
- No persistence: a server restart ends all games.
