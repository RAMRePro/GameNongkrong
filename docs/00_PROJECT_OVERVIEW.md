# 00 - Project Overview

## Vision

A browser based "hangout room" party game. Friends open a link on their laptops, walk a
little pixel character into a cozy room, gather around a table, and play a turn based card
game built for conversation. Think Gather Town's social space crossed with a simple party
card game. Low friction (no accounts), warm and casual, made for nongkrong.

## Who it is for and the context of use

- Small groups of friends, typically 4 (support 2 to 8)
- Playing on laptops in a browser, not a native app
- Casual social setting. The group may be physically together (same cafe / room) or remote. See the assumptions section about voice, this changes whether voice chat is needed
- Players should be able to join in under 30 seconds: open link, type name, pick a character, done

## Core experience pillars

1. **Zero friction entry.** A link and a name. Nothing to install, nothing to sign up for
2. **Presence and play.** You see your friends as little characters in a shared room, you can move and goof around, then you sit down and play
3. **Conversation first.** The minigame exists to spark talking and laughing, not to be a hard competitive game. "Vibes over winning" by default, with an optional points mode
4. **Easy to extend.** Adding new questions / decks is editing one JSON file. The host can also add custom cards in the room

## In scope for v1

- Landing page to create a room (host) or join a room by code / link
- Name + avatar selection, no accounts
- Shared pixel room with character movement synced across players
- A handful of interactive objects for flavor while waiting
- Lobby with ready state and host controls
- Turn system without dice: order set at start, rotates for N rounds
- The card minigame: draw a card, read the prompt, answer out loud, click done, next player
- Multiple card decks (Indonesian), host can toggle which decks are in play
- Emote reactions during a turn
- Optional simple scoring (chill mode vs points mode)
- Reconnect on refresh, basic host migration if the host leaves
- Deploy to Vercel + a free realtime provider

## Out of scope for v1 (candidate for later)

- Voice / video chat (WebRTC). Big complexity. See assumptions
- Persistent accounts, friend lists, profiles
- Saving game history or stats across sessions
- Mobile / touch optimized layout (basic responsive only)
- Many rooms / matchmaking / public lobbies
- Anti cheat beyond basic server side turn validation
- Monetization

## Assumptions to confirm (owner: please review)

These are the defaults the docs are written around. Each one is cheap to change in a doc,
but expensive to discover wrong after building. Confirm or correct:

| # | Topic | Assumed default | Why it matters |
|---|-------|-----------------|----------------|
| A1 | Players physically together or remote | Assume together OR they use external voice (Discord etc). No built in voice in v1 | If remote and they need voice, that is a whole WebRTC workstream |
| A2 | Realtime provider | PartyKit (Supabase Realtime as fallback) | Drives the entire networking doc and deploy steps |
| A3 | Max players | 2 to 8, default room target 4 | Affects layout, turn UI, room size |
| A4 | Scoring | Both modes, default "chill / no winner" | Affects voting, end screen, UI |
| A5 | Turn end condition | Host sets number of rounds (default 3), host can also end anytime | Affects game flow + UI |
| A6 | Movement | Free movement around the room is core, not optional | Movement adds real complexity. If it is just nice to have, v1 could be a single table screen |
| A7 | Card language and tone | Indonesian, friend group friendly (light to mildly spicy), host can toggle decks and add custom | Affects content and any filtering |
| A8 | Room persistence | Ephemeral. Room dies when empty. Rejoin works within a live session | Affects whether a database is needed at all |
| A9 | Aesthetic | Cozy lounge / cafe interior, warm palette (the uploaded reference is the fidelity target, not the literal scene) | Drives art direction and asset choice |
| A10 | Device target | Laptop / desktop primary | Affects layout and input (keyboard movement) |

## Glossary

- **Room** - one game session, identified by a short code and a shareable link
- **Host** - the player who created the room. Has extra controls (start, settings, kick, end). If they leave, host migrates to another player
- **Lobby** - the pre game state. Players are in the room and can move around, but the card game has not started
- **Turn order** - the fixed sequence of players, shuffled once at game start, then rotated each turn
- **Round** - one full cycle through all players. Game length is measured in rounds
- **Deck** - a themed set of question / prompt cards (for example "Ngobrol Dalam", "Lebih Pilih Mana")
- **Card** - a single prompt the active player draws and responds to
- **Active player** - the player whose turn it currently is
- **Phase** - one of `lobby`, `playing`, `ended`

## Success criteria for v1

- 4 friends can go from a shared link to playing together in under a minute
- Movement and turns feel synced (no obvious desync or "wrong person's turn")
- A full game (for example 3 rounds with 4 players, 12 turns) completes without anyone getting stuck
- Refreshing the page rejoins you to your spot, you do not lose your seat
- It is genuinely fun to play with friends, and adding a new question is trivial
