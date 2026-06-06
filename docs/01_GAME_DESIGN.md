# 01 - Game Design

This is the gameplay bible. It describes what the player experiences, the rules, and the
flow. Implementation details (how it is networked, how it renders) live in docs 02 to 04.

## 1. The room

A single cozy interior, designed to feel like a place you would hang out: a lounge / cafe
with warm lighting, plants, a couch area, a snack counter, and a big table in the middle.
The room is a tile based map (see doc 04). It is intentionally small enough that 8 players
never feel lost and the table is always near the center.

The table is the focal point. Visually it reads as "this is where the game happens". When
the game is in the lobby phase, the table has a soft prompt above it (for example "Duduk dan
mulai" for the host). When the game starts, the camera and UI focus on the table area.

## 2. Entering a room

### Landing page
Two clear actions:
- **Buat Ruangan** (Create room) - you become the host, a room is created with a short code (for example `KOPI-4821`) and a shareable link `/(room)/KOPI-4821`
- **Gabung** (Join) - enter a code, or arrive directly via a shared link

### Name and avatar
Before entering the room, a quick setup card:
- Type a display name (required, 1 to 16 chars, basic profanity guard optional)
- Pick a character sprite from a small set (for example 6 to 8 options) and optionally a color tint
- Button: **Masuk**

No password, no email, no account. Identity is `{name, avatar}` scoped to that room only.
Persist a lightweight client token in `localStorage` so a refresh rejoins the same seat.

## 3. The lobby (phase: lobby)

When players enter, they spawn near the door / entrance and can immediately walk around.
The lobby is social downtime before the game:

- A **player list** panel shows everyone in the room, their avatar, name, ready status, and who is the host
- Each player can toggle **ready / siap**
- The **host** sees a settings panel (decks, number of rounds, scoring mode, max players) and a **Mulai** (start) button. Start becomes available when at least 2 players are present (and optionally when all are ready, host's choice)
- Players can use interactive objects and emotes while waiting (section 6 and 9)

## 4. Players and avatars

- A player is `{ id, name, avatar:{sprite,color}, position, facing, ready, score, connected }`
- Avatars are pixel characters with 4 direction walk animations (see doc 04)
- Color tint lets two people who pick the same sprite still be distinguishable
- Each player has a name label floating above their character

## 5. Movement and interaction

- Movement with **WASD or arrow keys**. Optional click to move is a nice to have, keyboard is primary
- Characters collide with walls and furniture (collision layer in the tilemap)
- Players do not collide with each other (walk through), to avoid griefing / blocking
- When a player stands near an interactive object and presses **E** (or space), the interaction triggers
- Movement is synced to all players in real time (see doc 03 for the sync strategy)

## 6. Interactive objects (flavor, optional but recommended)

These are for fun and presence, not required for the core loop. Suggested set:

- **The table (center)** - the game trigger. In lobby, host starts the game here. During play, it shows the current card and turn info
- **Jukebox / speaker** - cycle background music tracks (synced room wide, host or anyone)
- **Whiteboard / corkboard** - shows the house rules / how to play
- **Snack counter** - press E to "grab a snack", plays a little emote above your head (pure flavor)
- **Bookshelf** - shows credits / about
- **Photo wall** - shows the list of decks currently enabled

Keep interactions short and snappy. None of them block the game.

## 7. Game phases

```
lobby  ->  playing  ->  ended  ->  (host can reset to) lobby
```

- **lobby**: free movement, host configures and starts
- **playing**: the turn loop runs (section 8)
- **ended**: results / recap screen, host can play again (back to lobby) or change settings

## 8. The turn system (no dice)

This is the heart of the request. No dice, no random movement. Instead:

1. **On game start**, the server shuffles the present players into a fixed **turn order** once (for example `[B, D, A, C]`). This order is shown to everyone
2. Play proceeds in that order, looping. After the last player, it wraps to the first
3. The game runs for a configured number of **rounds** (default 3). One round = one full pass through the order. So 4 players x 3 rounds = 12 turns total. A round counter and turn counter are visible
4. The host can also **end the game early** at any time
5. There is no movement on a board. "Turn" simply means it is that player's moment to draw a card and respond

### What happens on a turn (the minigame)

When it becomes player X's turn:

1. The UI highlights player X as the **active player** (their character glows / a spotlight, their entry in the player list is highlighted, a banner says "Giliran [Nama]")
2. The active player sees a **deck picker** if more than one deck is enabled (or the deck is auto chosen / random, host setting). They tap a deck to **draw a card**
3. A card is drawn from the enabled deck(s). The card prompt is shown large and readable in a **card modal** to everyone (so the group can react and discuss), with the active player clearly marked as the one answering
4. The active player **answers out loud** to the group (this is a conversation game, the answer is spoken, not typed). For some card types there is optional structured input (see card types below)
5. Other players can fire **emote reactions** during this time (section 9)
6. When the active player is done, they click **Selesai** (done). Optionally, in points mode, the other players first **vote** (section 10)
7. The turn passes to the next player in the order. Repeat until rounds are exhausted or the host ends the game

### Card types (so the loop is not monotonous)

Each card has a `type` that slightly changes the interaction:

- **`question`** - a prompt to answer out loud (most cards). Example: "Apa hal yang paling kamu syukuri minggu ini?"
- **`would_you_rather`** - two options, the active player picks and explains. Optionally everyone else also picks (quick poll) before the active player reveals
- **`never_have_i_ever`** - the active player reads it, everyone reacts (raise hand / emote) whether they have or have not. Light and fast
- **`trivia`** - has a hidden answer. The active player guesses, then taps "Lihat jawaban" to reveal. In points mode, correct guess scores
- **`hot_take` / `this_or_that`** - a debatable statement, the active player argues a side, others can pile on
- **`dare`** - a light social challenge. Others vote whether it was completed (points mode)

The data model for cards supports all of these with optional fields (see doc 03 and `data/decks.json`).

## 9. Reactions and emotes

- A small **emote bar** is always available (for example 4 to 6 emotes: laugh, love, shock, clap, fire, skull)
- Pressing an emote pops the emoji above your character and / or in a reaction stream near the card modal
- Emotes are ephemeral and purely social. They make turns lively. They are rate limited lightly to avoid spam

## 10. Scoring (optional, two modes)

Host chooses the mode in lobby settings:

- **Santai (chill) mode (default)** - no points, no winner. The end screen is just a friendly recap ("12 kartu, banyak ketawa"). This fits nongkrong best
- **Poin (points) mode** - after each turn, the other players vote (for example thumbs up = good answer, or a 1 to 3 star tap, or "completed" for dares). Points accumulate. The end screen shows a leaderboard. Keep voting fast and optional, it should never slow the vibe

Even in points mode, keep it light. This is a social game, not an esport.

## 11. Host controls

The host (and a migrated host) can:

- Configure **enabled decks** (toggle each deck on / off)
- Set **number of rounds** (for example 1 to 6, default 3)
- Set **scoring mode** (santai / poin)
- Set **max players**
- **Start** the game from the lobby
- **Skip** the current player's turn (if someone is AFK)
- **Kick** a player (removes them from the room)
- **End game early** (jump to the ended phase)
- **Play again** from the ended screen (reset to lobby, optionally reshuffle order)
- Optionally **add a custom card** to a deck during the session (a quick text box). Custom cards live only for that room session

## 12. End conditions and results

The game ends when:
- The configured number of rounds is completed, or
- The host ends it early, or
- Too few players remain to continue (for example everyone left)

On end, show a recap screen:
- Santai mode: a warm summary (number of turns, decks played, a fun stat or two, maybe a highlight reel of the last few cards)
- Poin mode: a leaderboard with the avatars and scores, a winner callout

Then: **Main lagi** (back to lobby) or **Ganti pengaturan**.

## 13. Edge cases (must handle)

- **Active player disconnects mid turn** - after a short grace period, the host can skip them, or the turn auto advances. Do not let the game freeze on a missing player
- **Host leaves** - migrate host to the next longest connected player. The new host gets the controls. Announce it in the room ("X sekarang jadi host")
- **Player joins mid game** - they spawn in and can move and react, but they are inserted into the turn order at the end (or only join the order next round). They are spectators for the current turn
- **Player rejoins after refresh** - using the stored client token, restore them to their seat, name, avatar, score, and position
- **Everyone leaves** - the room is cleaned up (ephemeral)
- **Duplicate names** - allow them, but disambiguate visually (color, or a small suffix)

## 14. Optional / future ideas (do not build in v1 unless asked)

- Proximity voice chat (WebRTC) for remote groups
- Custom room themes / unlockable rooms
- Mini side games at other objects (for example a quick reaction game at the jukebox)
- Saved decks and a deck editor UI (beyond per session custom cards)
- Persistent friend groups and history
- Spectator mode with a separate link
- Localization toggle (Indonesian / English decks)

## Player flow summary (happy path)

```
Host: Buat Ruangan -> set decks + 3 rounds + santai -> share link
Friends: open link -> type name -> pick avatar -> Masuk
Everyone: walk around, react, mess with the jukebox
Host: Mulai
Server: shuffle order [B, D, A, C], announce it
Turn loop: active player draws card -> reads -> answers out loud -> others react -> Selesai -> next
... 12 turns later ...
Ended: recap screen -> Main lagi
```
