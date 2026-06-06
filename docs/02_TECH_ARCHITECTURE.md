# 02 - Technical Architecture

## Goal

A small, fun, real time multiplayer web game that deploys cleanly to Vercel and stays on
free tiers. The trickiest constraint is real time multiplayer on Vercel, addressed below.

## The stack

| Layer | Choice | Why |
|-------|--------|-----|
| Web framework | Next.js (App Router) + TypeScript | First class on Vercel, great DX, handles routing and the static + serverless split |
| UI styling | Tailwind CSS | Fast, consistent, good for overlay UI on top of the game canvas |
| Game rendering | PixiJS | Lightweight 2D WebGL/Canvas renderer, excellent pixel art support (pixel perfect, integer scaling), you control the game loop. Alternative: Phaser 3 |
| Realtime | PartyKit | One stateful server instance per room, perfect for authoritative turn state. Alternative: Supabase Realtime |
| Map authoring | Tiled | Standard tilemap editor, export to JSON for the renderer to load |
| Language of content | Indonesian | Product audience |

### Why Next.js + Vercel
The owner is deploying to Vercel. Next.js is the natural fit: the landing page, the room
page, and any light API routes deploy as one project. Static assets (sprites, tiles, audio)
serve from `public/`.

### The realtime problem (read this carefully)

Vercel serverless functions are stateless and short lived. They cannot hold an open
WebSocket connection or keep room state in memory. A real time game needs a persistent
connection and a place to hold authoritative state (who is in the room, whose turn it is,
the current card). So the realtime layer must be a **separate service**, not a Vercel
function. Three good options:

**Option A - PartyKit (recommended for this game)**
- A "party" is a small server instance, one per room, that stays alive while players are connected and holds the room state in memory
- Maps perfectly to our model: 1 room = 1 party = the authoritative game state (lobby, turn order, current card, scores)
- Deploys with `npx partykit deploy`, generous free tier, simple client SDK that works alongside Next.js on Vercel
- Note: verify the current hosting / pricing status before committing, the project moved under Cloudflare. Worst case it can be self hosted on Cloudflare Workers + Durable Objects with the same model. Keep the networking code behind the transport interface (doc 03) so this is swappable

**Option B - Supabase Realtime (recommended fallback)**
- Managed, very stable, free tier, widely used. Uses Broadcast channels (and Presence) for real time messages
- There is no per room server compute, so use a **host authority** model: the host client holds and advances the authoritative game state and broadcasts updates, while Supabase relays messages. Presence handles who is connected
- Good if the owner already uses Supabase or prefers fully managed infra. Slightly more care needed around host migration since the host holds state

**Option C - Socket.io on a separate Node host (Railway / Render / Fly.io)**
- Classic, full control, server authoritative. Adds a second deploy target and a small always on server (may cost a little or sleep on free tiers)

**Decision for the docs:** write the client and protocol to be transport agnostic. Default
the implementation to **PartyKit** (server authoritative, cleanest for turns). If the owner
prefers Supabase, swap the transport implementation, the protocol in `lib/` does not change.
See doc 03 for the transport interface.

### Why PixiJS for rendering
We need crisp pixel art, sprite sheet animation, a camera that follows the player, and a
tile based room. PixiJS gives pixel perfect rendering (`roundPixels`, nearest neighbor
scaling) and a clean render loop without the weight of a full game engine. We do not need
physics. **Phaser 3** is the documented alternative if a batteries included engine is
preferred (built in tilemap loader, arcade physics, input), it also works well. Either is
fine, do not use both.

## Folder structure (target)

```
/
├── CLAUDE.md
├── docs/                       # design + specs
├── data/
│   └── decks.json              # card content
├── app/
│   ├── layout.tsx
│   ├── page.tsx                # landing: create / join
│   ├── room/
│   │   └── [roomId]/
│   │       └── page.tsx        # the room (hosts the game canvas + UI overlays)
│   └── api/                    # light Next API routes if needed (e.g. create room id)
├── components/                 # React UI overlays
│   ├── NameAvatarSetup.tsx
│   ├── Lobby.tsx
│   ├── PlayerList.tsx
│   ├── HostSettings.tsx
│   ├── TurnBanner.tsx
│   ├── CardModal.tsx
│   ├── DeckPicker.tsx
│   ├── EmoteBar.tsx
│   ├── ReactionStream.tsx
│   ├── ResultsScreen.tsx
│   └── Chat.tsx                # optional
├── game/                       # the client side game engine (PixiJS)
│   ├── GameCanvas.tsx          # React wrapper that mounts the Pixi app
│   ├── engine.ts               # init, render loop, resize, camera
│   ├── Player.ts               # sprite entity, animation, interpolation
│   ├── TileMap.ts              # load + render the Tiled map, collision lookup
│   ├── input.ts                # keyboard (WASD/arrows), interact key
│   └── interactables.ts        # object hotspots + handlers
├── lib/                        # SHARED by app + party (single source of truth)
│   ├── state.ts                # RoomState, Player, GameSettings, Phase types
│   ├── protocol.ts             # all client<->server message types
│   ├── transport.ts            # transport interface (PartyKit / Supabase impl)
│   ├── decks.ts                # load + type the decks, draw logic helpers
│   └── ids.ts                  # room code generation, client tokens
├── party/
│   └── index.ts                # PartyKit server: holds RoomState, handles messages
├── public/
│   └── assets/
│       ├── tiles/              # tileset images + room.tmj (Tiled export)
│       ├── characters/         # character sprite sheets
│       ├── audio/              # music + sfx
│       └── fonts/              # pixel + body fonts
├── package.json
├── tsconfig.json
├── tailwind.config.ts
├── next.config.js
├── partykit.json               # PartyKit config (if using PartyKit)
└── .env.local                  # provider keys (see below)
```

The key idea: `lib/` is imported by both the Next app and the PartyKit server, so the
`RoomState` shape and the message `protocol` can never disagree between client and server.

## Environment variables

Depends on the realtime provider. Examples:

PartyKit:
```
NEXT_PUBLIC_PARTYKIT_HOST=your-project.username.partykit.dev   # the deployed party host
```

Supabase (if used instead):
```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

Keep secrets out of the repo. On Vercel, set these in Project Settings -> Environment
Variables. `NEXT_PUBLIC_` vars are exposed to the browser (fine for these public values).

## Deployment

### Web app (Vercel)
1. Push the repo to GitHub
2. Import into Vercel, framework preset Next.js, default build
3. Add the env vars above
4. Deploy. Every push to main redeploys

### Realtime (PartyKit)
1. `npx partykit deploy` from the repo (configured via `partykit.json`)
2. It returns a host URL, set that as `NEXT_PUBLIC_PARTYKIT_HOST` on Vercel and redeploy the web app
3. Local dev: `npm run party:dev` runs the party locally, point the client at `localhost` in dev

(If Supabase is chosen, there is no separate deploy, just the env vars and the hosted
Supabase project.)

## Performance and scope notes

- Rooms are tiny (2 to 8 players). State is small. Movement updates are the highest frequency message, throttle them (see doc 03)
- Use integer scaling and nearest neighbor for pixels, cap the render loop to the display refresh
- Lazy load audio, keep sprite sheets small
- One room map for v1, loaded once

## Dependencies (indicative, confirm latest at build time)

- `next`, `react`, `react-dom`, `typescript`
- `tailwindcss`, `postcss`, `autoprefixer`
- `pixi.js` (rendering) or `phaser` (alternative)
- `partysocket` + `partykit` (PartyKit client + server) OR `@supabase/supabase-js` (if Supabase)
- `nanoid` (ids / room codes) or similar
- dev: `eslint`, `prettier`, types

Always check the current major versions when scaffolding rather than pinning from memory.
