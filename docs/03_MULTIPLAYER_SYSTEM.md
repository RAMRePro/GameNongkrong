# 03 - Multiplayer System

How players connect, how state stays in sync, and the exact message protocol. The types
here live in `lib/state.ts` and `lib/protocol.ts` and are imported by both the client and
the server.

## Authority model

The game is **server authoritative**. The server (a PartyKit room) is the single source of
truth for game state: who is in the room, the turn order, whose turn it is, the current
card, and scores. Clients send **intents** (for example "I want to draw a card", "I moved
here"). The server validates the intent against the rules, updates state, and broadcasts the
new state (or a delta) to everyone. Clients render whatever the server says.

This prevents the classic bugs: two people thinking it is their turn, a non host starting
the game, a player drawing a card when it is not their turn, etc.

If the Supabase fallback is used instead, the model becomes **host authority**: the host
client runs the same validation logic and broadcasts state, with Supabase relaying messages
and Presence tracking connections. The protocol below is identical, only where the logic
runs changes. Keep all rule logic in `lib/` pure functions so it can run on either the
PartyKit server or the host client.

## Transport interface (keep it swappable)

Put the realtime provider behind a small interface so PartyKit vs Supabase is a swap:

```ts
// lib/transport.ts
export interface Transport {
  connect(roomId: string, clientToken: string): Promise<void>;
  send(msg: ClientMessage): void;            // client -> server
  onMessage(handler: (msg: ServerMessage) => void): void;  // server -> client
  disconnect(): void;
}
```

Provide `createPartyKitTransport()` (default) and optionally `createSupabaseTransport()`.
The rest of the app only depends on `Transport`, never on the provider directly.

## State model

```ts
// lib/state.ts
export type Phase = "lobby" | "playing" | "ended";

export type Facing = "up" | "down" | "left" | "right";

export interface Avatar {
  sprite: string;   // sprite id from the character set, e.g. "char_03"
  color: string;    // hex tint, e.g. "#E8A14C"
}

export interface Player {
  id: string;          // stable id tied to the client token
  name: string;
  avatar: Avatar;
  x: number;           // tile or pixel position (pick one and be consistent)
  y: number;
  facing: Facing;
  ready: boolean;
  score: number;
  connected: boolean;  // false during a grace period before removal
  joinedAt: number;    // for host migration ordering
}

export interface GameSettings {
  enabledDeckIds: string[];
  totalRounds: number;     // default 3
  scoringMode: "santai" | "poin";
  maxPlayers: number;      // default 8, target 4
  deckPick: "active_choice" | "random"; // how the active player gets a card
}

export interface CardInPlay {
  deckId: string;
  card: Card;              // the drawn card (see decks)
  drawnByPlayerId: string;
  revealedAnswer: boolean; // for trivia
}

export interface RoomState {
  roomId: string;
  phase: Phase;
  hostId: string;
  players: Player[];
  settings: GameSettings;

  // turn loop (only meaningful while playing)
  turnOrder: string[];     // player ids, shuffled once at game start
  currentTurnIndex: number;// index into turnOrder
  round: number;           // 1..totalRounds
  currentCard: CardInPlay | null;

  // scoring
  // votes for the current turn (in poin mode), cleared each turn
  currentVotes: Record<string, number>; // voterId -> value
}
```

The `Card` type is defined alongside the deck data, see the deck schema at the end of this
doc and `data/decks.json`.

## Message protocol

All messages are typed. Use a discriminated union on `type`.

```ts
// lib/protocol.ts

// ---------- Client -> Server ----------
export type ClientMessage =
  | { type: "join"; name: string; avatar: Avatar }      // first connect
  | { type: "rejoin" }                                   // reconnect with existing token
  | { type: "move"; x: number; y: number; facing: Facing }
  | { type: "setReady"; ready: boolean }
  | { type: "updateSettings"; settings: Partial<GameSettings> } // host only
  | { type: "startGame" }                                // host only
  | { type: "drawCard"; deckId: string }                 // active player only
  | { type: "revealAnswer" }                             // active player only (trivia)
  | { type: "endTurn" }                                  // active player only
  | { type: "vote"; value: number }                      // others, poin mode
  | { type: "emote"; emote: string }                     // anyone
  | { type: "chat"; text: string }                       // anyone (optional feature)
  | { type: "skipTurn" }                                 // host only
  | { type: "kick"; playerId: string }                   // host only
  | { type: "endGame" }                                  // host only
  | { type: "playAgain" }                                // host only
  | { type: "addCustomCard"; deckId: string; card: Card };// host only (session scoped)

// ---------- Server -> Client ----------
export type ServerMessage =
  | { type: "roomState"; state: RoomState }              // full snapshot (on join / big changes)
  | { type: "playerJoined"; player: Player }
  | { type: "playerLeft"; playerId: string }
  | { type: "playerMoved"; playerId: string; x: number; y: number; facing: Facing }
  | { type: "settingsChanged"; settings: GameSettings }
  | { type: "gameStarted"; turnOrder: string[] }
  | { type: "turnChanged"; currentTurnIndex: number; round: number }
  | { type: "cardDrawn"; card: CardInPlay }
  | { type: "answerRevealed" }
  | { type: "scoreUpdate"; scores: Record<string, number> }
  | { type: "emote"; playerId: string; emote: string }
  | { type: "chat"; playerId: string; text: string }     // optional
  | { type: "hostChanged"; hostId: string }
  | { type: "gameEnded"; finalScores: Record<string, number> }
  | { type: "error"; code: string; message: string };
```

Strategy: send a full `roomState` snapshot on join, on game start, on phase change, and on
reconnect. For high frequency or small changes (movement, emotes, a single turn advance),
send the targeted message above. Clients keep a local copy of `RoomState` and apply deltas.

## Connection lifecycle

### Join (new player)
1. Client generates or loads a `clientToken` (stored in `localStorage`), connects via the transport
2. Client sends `join {name, avatar}`
3. Server creates a `Player`, adds to `players`, assigns host if first, sends `roomState` to the new client and `playerJoined` to others

### Rejoin (refresh / reconnect)
1. Client reconnects with the same `clientToken`
2. Client sends `rejoin`
3. Server finds the existing player by token, sets `connected = true`, sends a fresh `roomState`. The player keeps their seat, name, avatar, score, position, and place in the turn order

### Leave / disconnect
1. On socket close, server marks the player `connected = false` and starts a short grace timer (for example 20 to 30 seconds)
2. If they reconnect within grace, restore as above
3. If grace expires, remove them: send `playerLeft`, and:
   - if they were the host, run **host migration**
   - if they were the active player, advance / allow skip (see turn flow)
   - if the room is now empty, the room is cleaned up

### Host migration
If the host disconnects (grace expired), pick the new host as the connected player with the
smallest `joinedAt`. Set `hostId`, broadcast `hostChanged`. The new host's UI gains the host
controls.

## Movement sync

Movement is the highest frequency message. Keep it cheap:

- Client sends `move` at a throttled rate (for example every 80 to 120 ms while moving, and once when stopping). Do not send on every frame
- Server updates the player's position and broadcasts `playerMoved` to others (it can relay without heavy validation, movement is not game critical, just clamp to the map bounds and respect collision server side if you want to prevent walking through walls)
- Other clients **interpolate** the moving character toward the latest position for smoothness rather than snapping
- The local player moves immediately on input (client side prediction), the server position is authoritative only for others' view

## Turn flow (exact sequence with messages)

Assume players present, host has configured settings.

```
1. Host -> startGame
   Server: validate sender is host and >= 2 players
           shuffle players into turnOrder
           set phase = "playing", round = 1, currentTurnIndex = 0, currentCard = null
           broadcast gameStarted{turnOrder} + roomState

2. It is turnOrder[currentTurnIndex]'s turn. UI shows the active player.
   Active player -> drawCard{deckId}
   Server: validate sender is the active player, deckId is enabled
           pick a random card from that deck (avoid immediate repeats if possible)
           set currentCard, clear currentVotes
           broadcast cardDrawn{card}

3. (optional, trivia) Active player -> revealAnswer
   Server: set currentCard.revealedAnswer = true, broadcast answerRevealed

4. (optional, poin mode) Other players -> vote{value}
   Server: record currentVotes[voterId] = value

5. Active player -> endTurn
   Server: if poin mode, fold currentVotes into the active player's score, broadcast scoreUpdate
           clear currentCard and currentVotes
           advance: currentTurnIndex++
             if currentTurnIndex >= turnOrder.length:
                currentTurnIndex = 0; round++
                if round > totalRounds: phase = "ended"; broadcast gameEnded{finalScores}; STOP
           broadcast turnChanged{currentTurnIndex, round}

6. Repeat from step 2 until ended.
```

Host overrides at any point:
- `skipTurn` - server advances the turn exactly like `endTurn` but scores nothing
- `endGame` - server sets phase = "ended", broadcasts `gameEnded`
- `playAgain` (from ended) - server resets phase = "lobby", clears turn state, optionally reshuffles, broadcasts `roomState`

## Validation rules (server enforces)

- Only the host can: `startGame`, `updateSettings`, `skipTurn`, `kick`, `endGame`, `playAgain`, `addCustomCard`
- Only the **active player** can: `drawCard`, `revealAnswer`, `endTurn`
- `drawCard` requires `currentCard == null` (cannot redraw mid turn), and the deck must be enabled
- `vote` only counts in `poin` mode, only from non active players, one value per voter per turn (last write wins)
- Reject anything out of phase (for example `drawCard` while in lobby) with an `error` message
- Clamp movement to map bounds

## Reconnection and resilience

- Client keeps the last known `RoomState`, on reconnect it replaces it with the server snapshot
- If the active player is disconnected, the host can `skipTurn`. Optionally an auto skip timer after a longer idle
- All turn advancing logic is server side, so a flaky client cannot desync the turn

## Anti grief / safety (light)

- Rate limit `emote`, `chat`, and `move` server side
- Trim and length cap `name` and `chat`
- Host can `kick`. A kicked client's token is blocked from that room for the session

## Card / deck schema (shared with content)

```ts
// part of lib/decks.ts, content in data/decks.json
export type CardType =
  | "question"
  | "would_you_rather"
  | "never_have_i_ever"
  | "trivia"
  | "hot_take"
  | "this_or_that"
  | "dare";

export interface Card {
  id: string;
  type: CardType;
  text: string;               // the main prompt
  options?: string[];         // for would_you_rather / this_or_that
  answer?: string;            // for trivia (hidden until revealed)
  note?: string;              // optional small hint / instruction
}

export interface Deck {
  id: string;
  name: string;               // display name, Indonesian
  emoji: string;              // for the deck picker
  color: string;              // hex, themes the card modal
  description?: string;
  cards: Card[];
}

export interface DeckFile {
  decks: Deck[];
}
```

Drawing logic helper (in `lib/decks.ts`): given the enabled deck ids and a "recently drawn"
set, return a random unused card. Reshuffle the pool when exhausted.
