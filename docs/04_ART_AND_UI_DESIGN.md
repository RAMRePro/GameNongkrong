# 04 - Art and UI Design

Visual direction, pixel art specs, the UI layout, and where to get assets. The reference
image the owner shared (a Stardew style scene) sets the fidelity and warmth target. Our
scene is an interior hangout room, not that exact farmhouse.

## Visual direction

Cozy, warm, inviting. A lounge / cafe interior you would want to nongkrong in: wooden
floor, soft lamps, plants, a couch corner, a snack counter, posters on the wall, and a
prominent table in the center. Friendly and a little playful, not slick corporate. The pixel
art is the same crisp, readable style as the reference (clean outlines, warm saturated but
not neon colors).

## Pixel rendering rules (non negotiable for the look)

- **Base tile size: 32 x 32 px.** (16 x 16 is more retro but 32 is easier to author and read. Pick 32 and stay consistent. If using ready made 16px assets, scale the whole stage by an integer factor.)
- Render with **nearest neighbor** scaling, never smooth / bilinear. In CSS use `image-rendering: pixelated;` on the canvas. In PixiJS set `PIXI.settings.SCALE_MODE = NEAREST` (or `texture.source.scaleMode = "nearest"`) and `roundPixels = true`
- Scale the world by an **integer factor** (for example 2x or 3x) so pixels stay square. Do not scale by fractional amounts
- Keep all art on the same pixel grid. Do not mix resolutions

## Color palette

Use a small, cohesive warm palette. You can adopt a known pixel palette or this cozy set
(hex values, tweak freely):

- Background / floor wood: `#C8895A`, `#A86F47`
- Walls / cream: `#F2E3C9`, `#E4CBA0`
- Accent green (plants): `#6FA86B`, `#4E8050`
- Warm red / brand pop: `#D9603B`
- Soft cream UI panel: `#FBF3E2`
- Ink / outlines / text: `#3A2E28`
- Highlight / spotlight (active turn): `#F4C95D`

For UI accents, pick one or two brand colors. If this becomes a Pietra / branded product,
slot the brand palette in here. Known free palettes that fit a cozy look: "Apollo",
"Resurrect 64", "Endesga 32". Staying within one palette is what makes pixel art look
intentional rather than random.

## Tilesets and the room map

- Author the room in **Tiled** (free). Export as JSON (`.tmj`) into `public/assets/tiles/`
- Layer suggestion:
  1. `floor` - base ground tiles
  2. `walls` - walls and structure
  3. `furniture` - couch, counter, shelves, the table (visual)
  4. `decor` - plants, rugs, posters (above floor, below players where appropriate)
  5. `collision` - an object / tile layer marking solid tiles (not rendered, used for movement blocking)
  6. `objects` - point objects for interactables (the table, jukebox, etc.) with a `type` property the engine reads
- The renderer (`game/TileMap.ts`) loads the JSON, draws the visual layers, builds a collision lookup from the `collision` layer, and registers interactable hotspots from `objects`
- One room for v1. Design it so the table sits roughly center and there is open floor around it for 8 characters

## Character sprites

- Characters are pixel humans, roughly **32 wide x 48 tall** on a 32px grid (taller than one tile is fine, they occupy one tile for collision at the feet)
- Each character needs a **4 direction walk cycle**: down, up, left, right. 3 to 4 frames per direction, plus an idle frame per direction (idle can be frame 0)
- Lay out as a **sprite sheet** with a consistent frame size, rows = directions, columns = frames. Document the exact layout in a small `sprites.md` or as a JSON atlas next to the sheet
- Provide **6 to 8 distinct characters** for the avatar picker. A **color tint** (applied in Pixi) lets players further differentiate
- Above each character: a small **name label** (readable body font, not pixel font) and a slot for floating **emote** popups
- The **active player** gets a visual highlight (a soft glowing ring at their feet or a spotlight tint)

## Asset sources and licensing (important for deploy)

You will not hand draw everything. Recommended free / cheap, license clean sources:

- **LimeZu "Modern Interiors"** (itch.io) - this is the ideal match for a cozy lounge / cafe interior with characters, furniture, and animations. Check the license tier (some assets are paid, read the terms before shipping)
- **Kenney.nl** - large CC0 (public domain) asset packs, including top down and characters. Safest licensing
- **itch.io** pixel asset packs (filter by license) - many cozy interior and character packs
- **OpenGameArt.org** - free assets, check each asset's license (CC0 / CC-BY / GPL differ)
- Audio: **Pixabay**, **freesound.org** (check license), **Kenney audio**

Rules:
- Confirm the license allows use in a deployed web app, including any required attribution
- Keep an `ATTRIBUTIONS.md` listing each asset, author, source URL, and license. Surface credits in the in game "bookshelf / about" object
- Do not use ripped assets from commercial games (including the literal Stardew tileset). Use the reference only as a style target

If the owner wants original art, that is a separate task (commission or generate sprites
matching the 32px grid and palette).

## UI and UX

Layer a clean, readable UI on top of the pixel game world. Do not render long question text
in a pixel font, it is hard to read. The pattern: **pixel world + modern readable overlay
panels** with a light retro flavor (rounded panels, soft shadows, maybe a subtle pixel
border accent, warm cream backgrounds matching the palette).

### Screen layout (room page, while in room)

```
+--------------------------------------------------------------+
|  [Room code + share button]            [settings / leave]     |  top bar
|                                                               |
|                                                               |
|                 GAME CANVAS (the pixel room)                  |
|                 - your character + others                     |
|                 - the table highlighted                       |
|                                                               |
|                                              +--------------+ |
|                                              | PLAYER LIST  | |  side panel
|                                              | avatars,     | |
|                                              | names, ready | |
|                                              | host badge   | |
|                                              +--------------+ |
|  [emote bar]                              [chat (optional)]    |  bottom
+--------------------------------------------------------------+
```

### Key UI components

- **NameAvatarSetup** - the entry card: name field, character carousel, color picker, Masuk button
- **TopBar** - room code with a copy / share link button, leave button, and (host) a settings gear
- **PlayerList** - avatars, names, ready toggles, host badge, current turn highlight
- **HostSettings** (modal / panel) - deck toggles, rounds slider, scoring mode, max players, Mulai button
- **TurnBanner** - "Giliran [Nama]" with the active avatar, round and turn counters
- **DeckPicker** - shown to the active player on their turn (if active_choice): the enabled decks as tappable cards with emoji and color
- **CardModal** - the centerpiece during a turn. Big readable prompt, deck color theming, the card type styling (would you rather shows two options, trivia shows a "Lihat jawaban" button, etc.), and for the active player a **Selesai** button. Visible to everyone, with the active player marked as "menjawab"
- **EmoteBar** - 4 to 6 emote buttons, always available, rate limited
- **ReactionStream** - emotes pop near the card / over characters
- **ResultsScreen** - santai recap or poin leaderboard, plus Main lagi / Ganti pengaturan (host)
- **Chat** (optional) - simple text chat box

### UX principles

- The active player should be obvious to everyone at a glance (banner + highlight + player list)
- Card text must be large and legible (min comfortable reading size, high contrast on the panel)
- Buttons that only the active player or host can use should be hidden or disabled for others, not just ignored
- Keep the flow fast: drawing a card and ending a turn are one tap each. Never make the group wait on UI
- Indonesian copy throughout. Friendly tone

## Typography

- **Headings / titles / room code / playful labels:** a pixel font for character. Good free ones: "Press Start 2P", "Silkscreen", "VT323" (VT323 is more readable for slightly longer bits). Use sparingly, pixel fonts are for short text
- **Body text, card prompts, names, chat:** a clean readable sans serif. "Inter", "Nunito" (rounded and friendly, fits the cozy vibe), or the system font stack. Card prompts MUST use this, not a pixel font
- Load fonts via `next/font` for performance

## Sound and music

- **Ambient background music:** a chill lo fi / cozy loop. Volume low, with a mute toggle. The jukebox object can switch tracks (synced room wide)
- **SFX:** short sounds for join, footstep (optional, subtle), card draw, turn change, emote, button click, game end. Keep them soft, this is a hangout not an arcade
- Respect autoplay policies: start audio only after a user interaction (the Masuk click is a good unlock point)
- Sources: Pixabay, Kenney audio, freesound (check licenses), add to `ATTRIBUTIONS.md`

## Responsiveness

- Primary target is laptop / desktop (keyboard movement). Design for a typical laptop width
- Make the canvas scale to the viewport at integer factors where possible, letterbox if needed
- Basic responsive so it does not break on smaller windows, but full mobile / touch controls are out of scope for v1 (would need an on screen joystick)
