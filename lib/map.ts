// The room geometry: dimensions, furniture footprints, interactable spots,
// collision grid, and movement helpers. SHARED by the client renderer and the
// PartyKit server (which clamps movement authoritatively against the same grid).
// Relative imports only. No browser/Node APIs.

export const TILE = 16;
export const MAP_COLS = 26;
export const MAP_ROWS = 18;
export const WORLD_W = MAP_COLS * TILE; // 416
export const WORLD_H = MAP_ROWS * TILE; // 288

export type FurnitureKind =
  | "table"
  | "couch"
  | "armchair"
  | "jukebox"
  | "counter"
  | "bookshelf"
  | "plant"
  | "rug"
  | "board"
  | "photowall"
  | "door"
  | "lamp"
  | "barrel"
  | "window";

export interface Furniture {
  kind: FurnitureKind;
  col: number;
  row: number;
  w: number; // tiles
  h: number; // tiles
  solid?: boolean; // contributes to the collision grid
}

// col/row are top-left tile of the footprint.
export const FURNITURE: Furniture[] = [
  // floor rug under the table (purely visual)
  { kind: "rug", col: 9, row: 7, w: 8, h: 5 },

  // windows on the back wall (visual, on the wall row)
  { kind: "window", col: 5, row: 0, w: 2, h: 2 },
  { kind: "window", col: 19, row: 0, w: 2, h: 2 },

  // the centerpiece table (the game happens here)
  { kind: "table", col: 11, row: 8, w: 4, h: 2, solid: true },

  // lounge seating
  { kind: "couch", col: 2, row: 5, w: 4, h: 1, solid: true },
  { kind: "armchair", col: 21, row: 5, w: 2, h: 1, solid: true },

  // interactable stations
  { kind: "bookshelf", col: 2, row: 2, w: 2, h: 1, solid: true },
  { kind: "board", col: 8, row: 0, w: 3, h: 2 }, // whiteboard on the back wall
  { kind: "photowall", col: 14, row: 0, w: 3, h: 2 }, // photos on the back wall
  { kind: "jukebox", col: 2, row: 15, w: 1, h: 1, solid: true },
  { kind: "counter", col: 20, row: 15, w: 4, h: 1, solid: true },
  { kind: "barrel", col: 24, row: 15, w: 1, h: 1, solid: true },

  // plants and lamps for cozy flavor
  { kind: "plant", col: 24, row: 2, w: 1, h: 1, solid: true },
  { kind: "plant", col: 1, row: 16, w: 1, h: 1, solid: true },
  { kind: "plant", col: 24, row: 16, w: 1, h: 1, solid: true },
  { kind: "lamp", col: 18, row: 6, w: 1, h: 1, solid: true },
  { kind: "lamp", col: 7, row: 12, w: 1, h: 1, solid: true },

  // the entrance (visual only, on the bottom wall)
  { kind: "door", col: 12, row: 17, w: 2, h: 1 },
];

export type InteractableKind =
  | "table"
  | "jukebox"
  | "counter"
  | "bookshelf"
  | "board"
  | "photowall";

export interface Interactable {
  kind: InteractableKind;
  /** center point in tiles (fractional) */
  cx: number;
  cy: number;
  /** Indonesian label shown on the proximity hint */
  label: string;
}

export const INTERACTABLES: Interactable[] = [
  { kind: "table", cx: 13, cy: 9, label: "Meja Main" },
  { kind: "jukebox", cx: 2.5, cy: 15.5, label: "Jukebox" },
  { kind: "counter", cx: 22, cy: 15.5, label: "Cemilan" },
  { kind: "bookshelf", cx: 3, cy: 2.5, label: "Tentang" },
  { kind: "board", cx: 9.5, cy: 2, label: "Cara Main" },
  { kind: "photowall", cx: 15.5, cy: 2, label: "Deck Aktif" },
];

/** Spawn points (world pixels) near the entrance, spread so players do not stack. */
export const SPAWN_POINTS: ReadonlyArray<{ x: number; y: number }> = [
  { x: 9 * TILE + 8, y: 14 * TILE + 8 },
  { x: 11 * TILE + 8, y: 15 * TILE + 8 },
  { x: 13 * TILE + 8, y: 14 * TILE + 8 },
  { x: 15 * TILE + 8, y: 15 * TILE + 8 },
  { x: 10 * TILE + 8, y: 13 * TILE + 8 },
  { x: 16 * TILE + 8, y: 14 * TILE + 8 },
  { x: 8 * TILE + 8, y: 15 * TILE + 8 },
  { x: 17 * TILE + 8, y: 15 * TILE + 8 },
];

export function spawnPoint(index: number): { x: number; y: number } {
  return SPAWN_POINTS[index % SPAWN_POINTS.length];
}

// ---- Collision grid (built once) ----
function buildSolidGrid(): boolean[] {
  const grid = new Array<boolean>(MAP_COLS * MAP_ROWS).fill(false);
  const set = (c: number, r: number) => {
    if (c >= 0 && c < MAP_COLS && r >= 0 && r < MAP_ROWS) grid[r * MAP_COLS + c] = true;
  };
  // perimeter walls: top is 2 tiles tall, sides + bottom 1 tile
  for (let c = 0; c < MAP_COLS; c++) {
    set(c, 0);
    set(c, 1);
    set(c, MAP_ROWS - 1);
  }
  for (let r = 0; r < MAP_ROWS; r++) {
    set(0, r);
    set(MAP_COLS - 1, r);
  }
  // furniture footprints flagged solid
  for (const f of FURNITURE) {
    if (!f.solid) continue;
    for (let r = f.row; r < f.row + f.h; r++) {
      for (let c = f.col; c < f.col + f.w; c++) set(c, r);
    }
  }
  return grid;
}

export const SOLID_GRID: ReadonlyArray<boolean> = buildSolidGrid();

export function isSolidTile(col: number, row: number): boolean {
  if (col < 0 || col >= MAP_COLS || row < 0 || row >= MAP_ROWS) return true;
  return SOLID_GRID[row * MAP_COLS + col];
}

function isSolidPx(px: number, py: number): boolean {
  return isSolidTile(Math.floor(px / TILE), Math.floor(py / TILE));
}

// Player feet collision box (small box around the feet point (x,y)).
const FEET_HALF_W = 5;
const FEET_UP = 2;
const FEET_DOWN = 3;

/** Can the player's feet point legally occupy (x, y)? */
export function canStand(x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= WORLD_W || y >= WORLD_H) return false;
  const samples: Array<[number, number]> = [
    [x - FEET_HALF_W, y - FEET_UP],
    [x + FEET_HALF_W, y - FEET_UP],
    [x - FEET_HALF_W, y + FEET_DOWN],
    [x + FEET_HALF_W, y + FEET_DOWN],
    [x, y + FEET_DOWN],
  ];
  return !samples.some(([sx, sy]) => isSolidPx(sx, sy));
}

/** Clamp a desired position to the nearest legal one (axis-separated for sliding). */
export function resolveMove(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
): { x: number; y: number } {
  let x = fromX;
  let y = fromY;
  if (canStand(toX, y)) x = toX;
  if (canStand(x, toY)) y = toY;
  return { x, y };
}
