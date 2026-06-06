# 05 - Build Roadmap

A phased plan so the project is built in working, testable increments. Each phase ends with
something you can run and verify. Do not jump ahead, each phase depends on the last. The MVP
boundary is marked.

Legend: **Goal** = what this phase delivers. **Tasks** = the work. **Done when** =
acceptance criteria you can actually test.

---

## Phase 0 - Project setup and deploy skeleton

**Goal:** an empty but deployable app, realtime wired locally.

Tasks:
- Scaffold Next.js (App Router) + TypeScript + Tailwind
- Add the realtime provider (PartyKit by default): `partykit.json`, a stub `party/index.ts`, `partysocket` client
- Set up `lib/state.ts` and `lib/protocol.ts` with the types from doc 03 (even if unused yet)
- Add scripts: `dev`, `party:dev`, `build`, `lint`
- Deploy a hello world to Vercel, deploy the stub party

**Done when:** the site loads on Vercel, the party runs locally with `npm run party:dev`,
and the client can open a websocket to it and log a message round trip.

---

## Phase 1 - Landing, room creation, name and avatar

**Goal:** the entry flow, no realtime gameplay yet.

Tasks:
- Landing page (`app/page.tsx`): Buat Ruangan and Gabung
- Room code generation (`lib/ids.ts`), route `app/room/[roomId]/page.tsx`
- `NameAvatarSetup` component: name input, character carousel (placeholder boxes are fine for now), color picker, Masuk
- Store a `clientToken` and chosen `{name, avatar}` in `localStorage`

**Done when:** you can create a room, get a shareable link, open it (or the link in another
tab), set a name and avatar, and land on the room page. No multiplayer yet.

---

## Phase 2 - Realtime presence (lobby list)

**Goal:** players see each other join.

Tasks:
- Implement the transport (`lib/transport.ts`) and the PartyKit server handling `join`, `rejoin`, leave, and broadcasting `roomState` / `playerJoined` / `playerLeft`
- Server holds `RoomState` with `players` and `hostId`
- `PlayerList` component renders everyone, marks the host
- Handle disconnect grace + host migration (doc 03)

**Done when:** open the same room in 2+ tabs with different names, each sees the others in
the player list in real time, the first to join is host, closing a tab removes that player
after the grace period, and host migrates if the host leaves.

---

## Phase 3 - Render the room and move (local only)

**Goal:** the pixel world and a controllable character, single client.

Tasks:
- Mount PixiJS in `game/GameCanvas.tsx`, set nearest neighbor + integer scale
- Build / load a simple room map in `game/TileMap.ts` (a basic Tiled export or a hand coded tile array to start)
- Render the local player sprite with a 4 direction walk animation (placeholder sprite ok)
- Keyboard input (`game/input.ts`): WASD / arrows move, facing updates, animation plays
- Camera follows the player

**Done when:** you can walk a character around the room with smooth animation, pixels look
crisp, and it stays within the canvas. No sync yet.

---

## Phase 4 - Sync movement across players

**Goal:** see other players move in real time.

Tasks:
- Client sends throttled `move` intents (doc 03)
- Server relays `playerMoved`, clamps to bounds
- Render other players as sprites, **interpolate** their movement toward the latest position
- Local player uses client side prediction (moves immediately)

**Done when:** in 2+ tabs, moving in one tab shows smooth movement in the others, with no
obvious jitter or rubber banding, and names follow the characters.

---

## Phase 5 - Collision and interactables

**Goal:** the room feels solid and a little interactive.

Tasks:
- Build the collision lookup from the map's `collision` layer, block movement into solid tiles, keep players from leaving the room
- Players pass through each other (no player collision)
- Register interactable hotspots from the map's `objects` layer (`game/interactables.ts`)
- Implement the interact key (E / space) near an object, with at least: the table prompt, the jukebox (cycle music), and the rules board

**Done when:** characters cannot walk through walls or furniture, can walk past each other,
and pressing E near the jukebox / board / table triggers the expected interaction.

---

## Phase 6 - Game flow: ready, host start, turn order  ===== MVP core starts =====

**Goal:** the lobby to playing transition and the turn rotation engine (no cards yet).

Tasks:
- `setReady` and ready display in `PlayerList`
- `HostSettings`: deck toggles (read deck names from `data/decks.json`), rounds slider, scoring mode, max players, Mulai
- Server `startGame`: validate host + >=2 players, shuffle `turnOrder`, set phase playing, round 1, index 0, broadcast `gameStarted` + `roomState`
- `TurnBanner` showing the active player, round and turn counters
- Server `endTurn` / `skipTurn` advancing the turn and rounds, ending the game after `totalRounds`, broadcasting `turnChanged` / `gameEnded`
- A temporary "Selesai" button (active player only) to advance turns while testing

**Done when:** the host can start a game, a shuffled order is shown to all, the active
player highlight rotates correctly turn by turn and round by round, only the active player
can end the turn, and the game reaches the ended phase after the set rounds.

---

## Phase 7 - The card minigame

**Goal:** the actual party game loop.

Tasks:
- Load and type the decks (`lib/decks.ts`, content in `data/decks.json`)
- `DeckPicker` for the active player (or random per settings)
- Server `drawCard`: validate active player + enabled deck, pick a non repeating random card, set `currentCard`, broadcast `cardDrawn`
- `CardModal`: big readable prompt, deck theming, per card type rendering (would you rather options, trivia reveal button via `revealAnswer`, etc.), visible to all, active player gets Selesai
- Wire Selesai to `endTurn` (replacing the temporary button)

**Done when:** on each turn the active player draws a card, everyone sees the prompt clearly,
trivia reveal works, ending the turn clears the card and advances, and a full game of real
cards plays start to finish.

===== This is the playable MVP. Everything below is enrichment and polish. =====

---

## Phase 8 - Reactions, voting, scoring

**Goal:** liveliness and the optional points mode.

Tasks:
- `EmoteBar` + `ReactionStream`, server relays `emote`, rate limited, popups over characters and near the card
- Poin mode: `vote` from non active players, server folds votes into score on `endTurn`, broadcasts `scoreUpdate`
- `ResultsScreen`: santai recap vs poin leaderboard, host Main lagi / Ganti pengaturan (`playAgain`)
- Host `addCustomCard` (session scoped) via a small text box (optional within this phase)

**Done when:** players can react during turns, points mode accumulates and shows a
leaderboard at the end, santai mode shows a friendly recap, and the host can restart into a
new game.

---

## Phase 9 - Polish, audio, resilience

**Goal:** make it feel finished.

Tasks:
- Final art pass: real character sprites + tinting, finished room map, active player spotlight
- Audio: ambient music + mute, SFX for join / card / turn / emote / end, unlock on first interaction
- Reconnection hardening: refresh restores seat / score / position, active player disconnect handled (host skip + optional auto skip timer)
- Indonesian copy review, ensure no long dash characters in any copy
- Loading and error states, empty room cleanup, basic responsiveness
- `ATTRIBUTIONS.md` filled in for all assets

**Done when:** a refresh never loses your seat, a disconnced active player never freezes the
game, audio behaves, and the whole thing looks and feels cohesive.

---

## Phase 10 - Real playtest and ship

**Goal:** validate with actual friends and deploy for real.

Tasks:
- Deploy web to Vercel + party to its host, set env vars, point client at production
- Play a full session with 4 people on different laptops / networks
- Fix the friction found (anything confusing, slow, or desyncing)
- Tighten rate limits and validation based on what real users do

**Done when:** 4 friends go from a shared link to a finished game together with no manual
hand holding, and it is genuinely fun.

---

## Suggested order notes

- Phases 0 to 5 build the "shared room you can walk around in". Phases 6 to 7 build the
  game. If time is tight, the MVP is **Phases 0 to 7**. Voice, deck editor UI, extra rooms,
  and mobile are all post MVP
- Build the protocol and state types early (Phase 0) and keep client + server importing from
  `lib/`, this prevents the most painful class of multiplayer bugs
- Test multiplayer constantly with multiple browser tabs from Phase 2 onward
