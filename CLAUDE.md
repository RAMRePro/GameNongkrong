# CLAUDE.md

This file is the entry point for any AI coding agent (and humans) working on this project.
Read it fully before writing any code.

## What we are building

Working title: **NONGKRONG** (rename freely).

A web based multiplayer party game for friends hanging out, played on laptops in the
browser. The vibe is a cozy pixel art lounge (Gather Town style): each player controls a
small character that can walk around a room and interact with a few objects. In the middle
of the room there is a table. The table is the game. When players gather and the host
starts, the group plays a turn based "draw a card and answer" party game (no dice). Turn
order is fixed at the start and rotates until the configured number of rounds is reached.

Up to 4 players target (configurable 2 to 8). One player is the **host** and shares a room
code / link. Others join by opening the link and typing a name. **No accounts, no login,
no email.**

Target deployment: **Vercel**.

## Read these docs first, in this order

1. `docs/00_PROJECT_OVERVIEW.md` - vision, scope, and ASSUMPTIONS the owner still needs to confirm
2. `docs/01_GAME_DESIGN.md` - full game design: world, players, turns, the card minigame, decks, host controls
3. `docs/02_TECH_ARCHITECTURE.md` - stack, folder structure, realtime options, deployment
4. `docs/03_MULTIPLAYER_SYSTEM.md` - state model, message protocol, lobby/turn sync, reconnection
5. `docs/04_ART_AND_UI_DESIGN.md` - pixel art specs, palette, sprites, UI, fonts, sound, asset sources
6. `docs/05_BUILD_ROADMAP.md` - phased build plan with acceptance criteria per phase

Content for the card game lives in `data/decks.json` (already seeded with starter cards).

## Tech stack (summary, full reasoning in doc 02)

- **Next.js (App Router) + TypeScript** for the web app, deployed on Vercel
- **Tailwind CSS** for UI styling
- **PixiJS** for the pixel art game canvas (rendering, sprites, camera). Phaser is the documented alternative
- **PartyKit** as the realtime multiplayer layer (one stateful room server per game room). Supabase Realtime is the documented fallback if PartyKit hosting is not desired
- **Tiled** (external editor) to design the room map, exported to JSON

Vercel cannot host a long lived WebSocket server, so the realtime layer is intentionally a
separate service. See doc 02 and doc 03. Keep the networking code behind a small transport
interface so the realtime provider can be swapped without touching game logic.

## Repo structure (target)

```
/
├── CLAUDE.md                 <- you are here
├── docs/                     <- design + spec (read first, do not delete)
├── data/decks.json           <- card content, easy to extend
├── app/                      <- Next.js routes
│   ├── page.tsx              <- landing: create or join a room
│   └── room/[roomId]/page.tsx
├── components/               <- React UI (lobby, card modal, HUD, player list, chat)
├── game/                     <- game client engine (renderer, input, entities, camera)
├── lib/                      <- shared types, protocol, state helpers (used by app AND party)
├── party/                    <- PartyKit server (authoritative room state)
├── public/assets/            <- tiles, character sprites, audio, fonts
└── ...config files
```

`lib/` is the shared source of truth for state shapes and the message protocol so the
client and the server never drift. Both `app/` and `party/` import from `lib/`.

## Commands (set these up in Phase 0)

```
npm run dev        # Next.js dev server
npm run party:dev  # PartyKit dev server (local realtime)
npm run build      # production build
npm run lint
# deploy: push to Vercel (web) + `npx partykit deploy` (realtime), see doc 02
```

## Coding conventions

- TypeScript strict mode on. No `any` unless unavoidable and commented why
- Functional React components and hooks. Keep components small and focused
- All multiplayer messages and state shapes are typed in `lib/protocol.ts` and `lib/state.ts`. Never send untyped objects over the wire
- The server is authoritative for game state (turn order, whose turn it is, current card, scores). Clients send intents, the server validates and broadcasts the resulting state
- Keep the realtime transport behind an interface (see doc 03) so PartyKit vs Supabase is a swap
- All player facing copy is in Indonesian by default
- Do not use the long dash character in any user facing copy or generated content. Use commas, parentheses, or a normal hyphen
- Free tier friendly: avoid anything that needs a paid service to run

## Definition of done (per feature)

A feature is done when:
1. It works locally with `npm run dev` + `npm run party:dev`
2. It is typed end to end (no protocol guesswork)
3. It survives a page refresh where it reasonably should (rejoin works)
4. It still deploys cleanly to Vercel
5. It matches the relevant section of the design docs, or the deviation is noted

## Hard constraints (do not break)

- No user accounts or login. Identity is just a name + chosen avatar, scoped to a room
- Must remain deployable on Vercel free tier (web) with a free tier realtime provider
- Desktop / laptop is the primary target. Basic responsiveness is fine, full mobile polish is out of scope for v1
- Card questions and all room copy in Indonesian unless told otherwise

## When something is ambiguous

Check doc 00 "Assumptions to confirm" first. If still unclear, make the simplest reasonable
choice that keeps the project deployable and leave a short `// DECISION:` comment explaining it.
