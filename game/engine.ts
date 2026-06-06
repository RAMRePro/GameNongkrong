// Canvas 2D game engine. DECISION: we use a hand-written Canvas 2D renderer
// instead of PixiJS. Since all art is generated procedurally we do not need a
// texture/spritesheet pipeline, and Canvas 2D removes all SSR/WebGL/bundle risk
// for a guaranteed-clean deployable build. Crisp pixels come from integer scaling
// + imageSmoothingEnabled=false. Client-only module (uses document/canvas/RAF).
import {
  TILE,
  WORLD_W,
  WORLD_H,
  FURNITURE,
  INTERACTABLES,
  resolveMove,
  type Furniture,
  type InteractableKind,
} from "../lib/map";
import { PLAYER_SPEED } from "../lib/constants";
import { emoteById } from "../lib/constants";
import type { Facing, Player } from "../lib/state";
import { getSpriteFrame, SPRITE_H } from "./sprites";

const INTERACT_RANGE = 30; // world px
const ANIM_FPS = 8;

interface RenderPlayer {
  id: string;
  name: string;
  sprite: string;
  color: string;
  x: number;
  y: number;
  tx: number;
  ty: number;
  facing: Facing;
  moving: boolean;
  animT: number;
}

interface EmotePop {
  id: number;
  playerId: string;
  emoji: string;
  t0: number;
}

export interface EngineCallbacks {
  onMove: (x: number, y: number, facing: Facing) => void;
  onInteract: (kind: InteractableKind) => void;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private bg: HTMLCanvasElement;
  private cb: EngineCallbacks;

  private players = new Map<string, RenderPlayer>();
  private selfId = "";
  private activeId: string | null = null;
  private selfInit = false;

  private keys = new Set<string>();
  private emotes: EmotePop[] = [];
  private emoteSeq = 1;
  private musicOn = false;
  private partyUntil = 0;

  private raf = 0;
  private lastTime = 0;
  private lastSentAt = 0;
  private wasMoving = false;

  // camera transform for this frame (world*scale + t)
  private scale = 2;
  private tx = 0;
  private ty = 0;

  private nearKind: InteractableKind | null = null;
  private nearLabel = "";

  constructor(canvas: HTMLCanvasElement, cb: EngineCallbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d")!;
    this.cb = cb;
    this.bg = buildBackground();
    this.bindInput();
    this.lastTime = performance.now();
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  // ---- public API ----
  setPlayers(players: Player[], selfId: string, activeId: string | null) {
    this.selfId = selfId;
    this.activeId = activeId;
    const seen = new Set<string>();
    for (const p of players) {
      seen.add(p.id);
      let rp = this.players.get(p.id);
      if (!rp) {
        rp = {
          id: p.id,
          name: p.name,
          sprite: p.avatar.sprite,
          color: p.avatar.color,
          x: p.x,
          y: p.y,
          tx: p.x,
          ty: p.y,
          facing: p.facing,
          moving: false,
          animT: 0,
        };
        this.players.set(p.id, rp);
      }
      rp.name = p.name;
      rp.sprite = p.avatar.sprite;
      rp.color = p.avatar.color;
      if (p.id === selfId) {
        // engine owns self position after first sync (client-side prediction)
        if (!this.selfInit) {
          rp.x = p.x;
          rp.y = p.y;
          rp.tx = p.x;
          rp.ty = p.y;
          rp.facing = p.facing;
          this.selfInit = true;
        }
      } else {
        rp.tx = p.x;
        rp.ty = p.y;
        rp.facing = p.facing;
      }
    }
    for (const id of [...this.players.keys()]) {
      if (!seen.has(id)) this.players.delete(id);
    }
  }

  /** Update one player's target position (from a server playerMoved, bypassing React). */
  setTarget(playerId: string, x: number, y: number, facing: Facing) {
    if (playerId === this.selfId) return; // engine owns the local player
    const rp = this.players.get(playerId);
    if (rp) {
      rp.tx = x;
      rp.ty = y;
      rp.facing = facing;
    }
  }

  pushEmote(playerId: string, emoteId: string) {
    const def = emoteById(emoteId);
    if (!def) return;
    this.emotes.push({ id: this.emoteSeq++, playerId, emoji: def.emoji, t0: performance.now() });
  }

  setMusicOn(on: boolean) {
    this.musicOn = on;
  }

  /** Trigger the konami-style easter egg: everyone does a little jump (visual only). */
  party() {
    this.partyUntil = performance.now() + 1400;
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
  }

  // ---- input ----
  private bindInput() {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
  }

  private typingInField(): boolean {
    const el = document.activeElement;
    if (!el) return false;
    const tag = el.tagName;
    return tag === "INPUT" || tag === "TEXTAREA" || (el as HTMLElement).isContentEditable;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (this.typingInField()) return;
    const k = e.key.toLowerCase();
    if (MOVE_KEYS.has(k) || k === " " || k === "arrowup" || k === "arrowdown") {
      // prevent page scroll on arrows/space
      if (k === " " || k.startsWith("arrow")) e.preventDefault();
    }
    if (k === "e" && !e.repeat) {
      if (this.nearKind) this.cb.onInteract(this.nearKind);
      return;
    }
    this.keys.add(k);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };

  private onBlur = () => {
    this.keys.clear();
  };

  // ---- main loop ----
  private loop(now: number) {
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.update(dt, now);
    this.render(now);
    this.raf = requestAnimationFrame(this.loop);
  }

  private update(dt: number, now: number) {
    const self = this.players.get(this.selfId);
    if (self) {
      let dx = 0;
      let dy = 0;
      if (this.keys.has("a") || this.keys.has("arrowleft")) dx -= 1;
      if (this.keys.has("d") || this.keys.has("arrowright")) dx += 1;
      if (this.keys.has("w") || this.keys.has("arrowup")) dy -= 1;
      if (this.keys.has("s") || this.keys.has("arrowdown")) dy += 1;
      const moving = dx !== 0 || dy !== 0;
      if (moving) {
        const len = Math.hypot(dx, dy) || 1;
        const nx = self.x + (dx / len) * PLAYER_SPEED * dt;
        const ny = self.y + (dy / len) * PLAYER_SPEED * dt;
        const r = resolveMove(self.x, self.y, nx, ny);
        self.x = r.x;
        self.y = r.y;
        // facing from dominant axis
        if (Math.abs(dx) > Math.abs(dy)) self.facing = dx < 0 ? "left" : "right";
        else self.facing = dy < 0 ? "up" : "down";
        self.animT += dt;
      }
      self.moving = moving;

      // throttled network send
      if (moving && now - this.lastSentAt >= 90) {
        this.cb.onMove(Math.round(self.x), Math.round(self.y), self.facing);
        this.lastSentAt = now;
      } else if (!moving && this.wasMoving) {
        this.cb.onMove(Math.round(self.x), Math.round(self.y), self.facing);
        this.lastSentAt = now;
      }
      this.wasMoving = moving;

      // nearest interactable
      this.nearKind = null;
      this.nearLabel = "";
      let best = INTERACT_RANGE;
      for (const it of INTERACTABLES) {
        const cx = it.cx * TILE;
        const cy = it.cy * TILE;
        const d = Math.hypot(self.x - cx, self.y - cy);
        if (d < best) {
          best = d;
          this.nearKind = it.kind;
          this.nearLabel = it.label;
        }
      }
    }

    // interpolate others
    for (const rp of this.players.values()) {
      if (rp.id === this.selfId) continue;
      const k = Math.min(1, dt * 12);
      const ox = rp.x;
      const oy = rp.y;
      rp.x += (rp.tx - rp.x) * k;
      rp.y += (rp.ty - rp.y) * k;
      const moved = Math.hypot(rp.x - ox, rp.y - oy);
      rp.moving = moved > 0.3;
      if (rp.moving) rp.animT += dt;
    }

    // expire emotes
    this.emotes = this.emotes.filter((e) => now - e.t0 < 1500);
  }

  private render(now: number) {
    const ctx = this.ctx;
    const cssW = this.canvas.clientWidth || 800;
    const cssH = this.canvas.clientHeight || 500;
    if (this.canvas.width !== cssW || this.canvas.height !== cssH) {
      this.canvas.width = cssW;
      this.canvas.height = cssH;
    }
    // scale: largest integer that fits, clamped
    const fit = Math.min(cssW / WORLD_W, cssH / WORLD_H);
    const scale = Math.max(1, Math.min(4, Math.floor(fit)));
    this.scale = scale;

    const viewW = cssW / scale;
    const viewH = cssH / scale;
    const self = this.players.get(this.selfId);
    let camX: number;
    let camY: number;
    if (WORLD_W <= viewW) camX = (WORLD_W - viewW) / 2;
    else camX = clamp((self?.x ?? WORLD_W / 2) - viewW / 2, 0, WORLD_W - viewW);
    if (WORLD_H <= viewH) camY = (WORLD_H - viewH) / 2;
    else camY = clamp((self?.y ?? WORLD_H / 2) - viewH / 2, 0, WORLD_H - viewH);
    this.tx = Math.round(-camX * scale);
    this.ty = Math.round(-camY * scale);

    // backdrop (letterbox)
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#1b1814";
    ctx.fillRect(0, 0, cssW, cssH);

    // ---- world space ----
    ctx.setTransform(scale, 0, 0, scale, this.tx, this.ty);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.bg, 0, 0);
    this.drawJukeboxLights(ctx, now);

    // active spotlight under feet
    if (this.activeId) {
      const a = this.players.get(this.activeId);
      if (a) {
        const grd = ctx.createRadialGradient(a.x, a.y - 2, 1, a.x, a.y - 2, 16);
        grd.addColorStop(0, "rgba(244,201,93,0.55)");
        grd.addColorStop(1, "rgba(244,201,93,0)");
        ctx.fillStyle = grd;
        ctx.fillRect(a.x - 16, a.y - 14, 32, 22);
      }
    }

    // interaction ring
    if (this.nearKind && self) {
      const it = INTERACTABLES.find((i) => i.kind === this.nearKind);
      if (it) {
        const cx = it.cx * TILE;
        const cy = it.cy * TILE;
        const pulse = 0.5 + 0.5 * Math.sin(now / 200);
        ctx.strokeStyle = `rgba(255,236,170,${0.5 + 0.4 * pulse})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy + 4, 9 + pulse * 2, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // players sorted by feet y (painter's algorithm)
    const inParty = now < this.partyUntil;
    const ordered = [...this.players.values()].sort((a, b) => a.y - b.y);
    for (const rp of ordered) {
      const frame = rp.moving ? Math.floor(rp.animT * ANIM_FPS) % 4 : 0;
      const img = getSpriteFrame(rp.sprite, rp.color, rp.facing, frame);
      let jump = 0;
      if (inParty) {
        const t = (now - (this.partyUntil - 1400)) / 1400; // 0..1 over the party window
        jump = Math.abs(Math.sin(t * Math.PI * 4)) * 5; // ~4 hops, 5px high
      }
      ctx.drawImage(
        img,
        Math.round(rp.x) - 8,
        Math.round(rp.y) - (SPRITE_H - 2) - Math.round(jump),
      );
    }

    // ---- screen space (crisp text) ----
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true;
    for (const rp of ordered) {
      this.drawLabel(ctx, rp);
    }
    for (const e of this.emotes) {
      const rp = this.players.get(e.playerId);
      if (!rp) continue;
      const age = (now - e.t0) / 1500;
      const sx = this.sx(rp.x);
      const sy = this.sy(rp.y - SPRITE_H - 6) - age * 26;
      ctx.globalAlpha = 1 - age;
      ctx.font = "20px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(e.emoji, sx, sy);
      ctx.globalAlpha = 1;
    }

    // E hint
    if (this.nearKind && self) {
      const label = `Tekan E: ${this.nearLabel}`;
      ctx.font = "600 12px Nunito, system-ui, sans-serif";
      const w = ctx.measureText(label).width + 16;
      const bx = this.sx(self.x) - w / 2;
      const by = this.sy(self.y) + 8;
      ctx.fillStyle = "rgba(28,24,20,0.85)";
      roundRect(ctx, bx, by, w, 20, 6);
      ctx.fill();
      ctx.fillStyle = "#ffeaa0";
      ctx.textAlign = "center";
      ctx.fillText(label, this.sx(self.x), by + 14);
    }
  }

  private drawLabel(ctx: CanvasRenderingContext2D, rp: RenderPlayer) {
    const sx = this.sx(rp.x);
    const sy = this.sy(rp.y - SPRITE_H - 2);
    ctx.font = "700 11px Nunito, system-ui, sans-serif";
    ctx.textAlign = "center";
    const w = ctx.measureText(rp.name).width + 12;
    const isActive = rp.id === this.activeId;
    ctx.fillStyle = isActive ? "rgba(217,96,59,0.92)" : "rgba(28,24,20,0.7)";
    roundRect(ctx, sx - w / 2, sy - 14, w, 16, 5);
    ctx.fill();
    ctx.fillStyle = "#fff7ea";
    ctx.fillText(rp.name, sx, sy - 2);
  }

  private drawJukeboxLights(ctx: CanvasRenderingContext2D, now: number) {
    if (!this.musicOn) return;
    const jb = FURNITURE.find((f) => f.kind === "jukebox");
    if (!jb) return;
    const x = jb.col * TILE;
    const y = jb.row * TILE;
    const colors = ["#ff6b6b", "#ffd93d", "#6bcB77", "#4d96ff"];
    for (let i = 0; i < 3; i++) {
      const on = Math.floor(now / 180 + i) % colors.length;
      ctx.fillStyle = colors[on];
      ctx.fillRect(x + 3 + i * 4, y + 4, 2, 2);
    }
  }

  private sx(wx: number): number {
    return Math.round(wx * this.scale) + this.tx;
  }
  private sy(wy: number): number {
    return Math.round(wy * this.scale) + this.ty;
  }
}

const MOVE_KEYS = new Set(["w", "a", "s", "d", "arrowleft", "arrowright", "arrowup", "arrowdown"]);

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---------------- Background (static room art) ----------------
function buildBackground(): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = WORLD_W;
  cv.height = WORLD_H;
  const ctx = cv.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;

  drawFloor(ctx);
  drawWalls(ctx);
  // furniture in two passes: floor-level decor (rug) first, then objects
  for (const f of FURNITURE) if (f.kind === "rug") drawFurniture(ctx, f);
  for (const f of FURNITURE) if (f.kind !== "rug") drawFurniture(ctx, f);
  return cv;
}

function drawFloor(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = "#C8895A";
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  // plank lines
  ctx.fillStyle = "#b97c4d";
  for (let y = 0; y < WORLD_H; y += TILE) ctx.fillRect(0, y + TILE - 1, WORLD_W, 1);
  ctx.fillStyle = "rgba(255,255,255,0.04)";
  for (let y = 0; y < WORLD_H; y += TILE) ctx.fillRect(0, y, WORLD_W, 1);
  // subtle seams
  ctx.fillStyle = "rgba(120,80,50,0.18)";
  for (let r = 0; r * TILE < WORLD_H; r++) {
    const off = (r % 2) * (TILE / 2);
    for (let x = off; x < WORLD_W; x += TILE * 2) ctx.fillRect(x, r * TILE, 1, TILE);
  }
}

function drawWalls(ctx: CanvasRenderingContext2D) {
  const wall = "#E4CBA0";
  const wallHi = "#F2E3C9";
  const base = "#b89a6f";
  // top wall (2 tiles)
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, WORLD_W, TILE * 2);
  ctx.fillStyle = wallHi;
  ctx.fillRect(0, 0, WORLD_W, 3);
  ctx.fillStyle = base;
  ctx.fillRect(0, TILE * 2 - 2, WORLD_W, 2);
  // side walls (1 tile)
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, TILE, WORLD_H);
  ctx.fillRect(WORLD_W - TILE, 0, TILE, WORLD_H);
  ctx.fillStyle = base;
  ctx.fillRect(TILE - 2, 0, 2, WORLD_H);
  ctx.fillRect(WORLD_W - TILE, 0, 2, WORLD_H);
  // bottom wall (1 tile)
  ctx.fillStyle = wall;
  ctx.fillRect(0, WORLD_H - TILE, WORLD_W, TILE);
  ctx.fillStyle = base;
  ctx.fillRect(0, WORLD_H - TILE, WORLD_W, 2);
}

function drawFurniture(ctx: CanvasRenderingContext2D, f: Furniture) {
  const x = f.col * TILE;
  const y = f.row * TILE;
  const w = f.w * TILE;
  const h = f.h * TILE;
  switch (f.kind) {
    case "rug": {
      ctx.fillStyle = "#C9743E";
      fillRound(ctx, x + 2, y + 2, w - 4, h - 4, 6);
      ctx.fillStyle = "#a85a2c";
      strokeRound(ctx, x + 2, y + 2, w - 4, h - 4, 6, 2);
      ctx.fillStyle = "rgba(255,240,210,0.18)";
      fillRound(ctx, x + 8, y + 8, w - 16, h - 16, 4);
      break;
    }
    case "table": {
      // shadow
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      fillRound(ctx, x + 2, y + h - 4, w - 4, 6, 3);
      // top
      ctx.fillStyle = "#9c6b3e";
      fillRound(ctx, x, y - 4, w, h + 2, 5);
      ctx.fillStyle = "#b5793f";
      fillRound(ctx, x + 2, y - 6, w - 4, h - 2, 5);
      ctx.fillStyle = "rgba(255,240,210,0.25)";
      ctx.fillRect(x + 5, y - 4, w - 10, 2);
      // a little deck of cards on the table
      ctx.fillStyle = "#fbf3e2";
      ctx.fillRect(x + w / 2 - 6, y, 6, 8);
      ctx.fillStyle = "#d9603b";
      ctx.fillRect(x + w / 2 + 1, y - 1, 6, 8);
      ctx.strokeStyle = "#3a2e28";
      ctx.lineWidth = 1;
      ctx.strokeRect(x + w / 2 - 6, y, 6, 8);
      break;
    }
    case "couch":
    case "armchair": {
      const c = f.kind === "couch" ? "#5b7c8b" : "#7a6b8b";
      ctx.fillStyle = "rgba(0,0,0,0.15)";
      fillRound(ctx, x + 1, y + h - 3, w - 2, 5, 3);
      ctx.fillStyle = darkenHex(c, 0.2);
      fillRound(ctx, x, y - 6, w, h + 6, 4);
      ctx.fillStyle = c;
      fillRound(ctx, x + 2, y - 4, w - 4, h + 2, 4);
      // cushions
      ctx.fillStyle = darkenHex(c, -0.12);
      const seats = Math.max(1, Math.round(f.w / 2));
      for (let i = 0; i < seats; i++) {
        fillRound(ctx, x + 3 + i * ((w - 6) / seats), y - 2, (w - 6) / seats - 2, h - 2, 3);
      }
      break;
    }
    case "jukebox": {
      ctx.fillStyle = "#3a2e3a";
      fillRound(ctx, x + 1, y - 6, w - 2, h + 6, 4);
      ctx.fillStyle = "#5a3f63";
      fillRound(ctx, x + 2, y - 6, w - 4, 6, 4);
      ctx.fillStyle = "#1f1820";
      ctx.fillRect(x + 3, y + 7, w - 6, 6);
      break;
    }
    case "counter": {
      ctx.fillStyle = "#8a5a36";
      fillRound(ctx, x, y - 6, w, h + 6, 3);
      ctx.fillStyle = "#a86f47";
      ctx.fillRect(x, y - 6, w, 4);
      // snacks
      const snack = ["#e8453c", "#ffd93d", "#6bcB77", "#f0935b"];
      for (let i = 0; i < f.w * 2; i++) {
        ctx.fillStyle = snack[i % snack.length];
        ctx.fillRect(x + 4 + i * 7, y - 4, 3, 3);
      }
      break;
    }
    case "bookshelf": {
      ctx.fillStyle = "#6e4a2e";
      fillRound(ctx, x, y - 8, w, h + 8, 2);
      const books = ["#d9603b", "#5b7cb8", "#4e8050", "#e0a030", "#c77dc0"];
      for (let s = 0; s < 2; s++) {
        for (let i = 0; i < f.w * 3; i++) {
          ctx.fillStyle = books[(i + s) % books.length];
          ctx.fillRect(x + 2 + i * 5, y - 6 + s * 7, 4, 6);
        }
      }
      break;
    }
    case "plant": {
      ctx.fillStyle = "#b5651d";
      fillRound(ctx, x + 4, y + 8, w - 8, h - 8, 2);
      ctx.fillStyle = "#4e8050";
      fillRound(ctx, x + 1, y - 4, w - 2, 12, 6);
      ctx.fillStyle = "#6fa86b";
      fillRound(ctx, x + 3, y - 6, w - 8, 8, 4);
      break;
    }
    case "lamp": {
      ctx.fillStyle = "#6b5640";
      ctx.fillRect(x + w / 2 - 1, y, 2, h);
      const grd = ctx.createRadialGradient(x + w / 2, y - 2, 1, x + w / 2, y - 2, 14);
      grd.addColorStop(0, "rgba(255,224,150,0.5)");
      grd.addColorStop(1, "rgba(255,224,150,0)");
      ctx.fillStyle = grd;
      ctx.fillRect(x - 8, y - 14, w + 16, 22);
      ctx.fillStyle = "#ffe6a3";
      fillRound(ctx, x + 2, y - 8, w - 4, 8, 3);
      break;
    }
    case "barrel": {
      ctx.fillStyle = "#7a5436";
      fillRound(ctx, x + 2, y, w - 4, h, 3);
      ctx.fillStyle = "#5d3f28";
      ctx.fillRect(x + 2, y + 4, w - 4, 1);
      ctx.fillRect(x + 2, y + 10, w - 4, 1);
      break;
    }
    case "door": {
      ctx.fillStyle = "#6b4a2e";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "#4a3221";
      ctx.fillRect(x + 2, y + 2, w - 4, h - 2);
      ctx.fillStyle = "#e0a030";
      ctx.fillRect(x + w - 6, y + h / 2, 2, 2);
      break;
    }
    case "window": {
      ctx.fillStyle = "#3a2e28";
      ctx.fillRect(x, y + 2, w, h - 4);
      const grd = ctx.createLinearGradient(x, y, x, y + h);
      grd.addColorStop(0, "#9fd2e8");
      grd.addColorStop(1, "#cfeaf2");
      ctx.fillStyle = grd;
      ctx.fillRect(x + 2, y + 4, w - 4, h - 8);
      ctx.fillStyle = "#3a2e28";
      ctx.fillRect(x + w / 2 - 1, y + 4, 2, h - 8);
      ctx.fillRect(x + 2, y + h / 2 - 1, w - 4, 2);
      break;
    }
    case "board": {
      ctx.fillStyle = "#3a2e28";
      ctx.fillRect(x, y + 2, w, h - 2);
      ctx.fillStyle = "#fbf6ea";
      ctx.fillRect(x + 2, y + 4, w - 4, h - 6);
      ctx.fillStyle = "#9aa6b2";
      for (let i = 0; i < 3; i++) ctx.fillRect(x + 5, y + 8 + i * 4, w - 12 - (i % 2) * 6, 1);
      ctx.fillStyle = "#d9603b";
      ctx.fillRect(x + 5, y + 5, 8, 2);
      break;
    }
    case "photowall": {
      const cols = ["#d9603b", "#5b7cb8", "#4e8050"];
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = "#3a2e28";
        ctx.fillRect(x + 2 + i * 14, y + 4, 11, 11);
        ctx.fillStyle = cols[i];
        ctx.fillRect(x + 4 + i * 14, y + 6, 7, 7);
      }
      break;
    }
  }
}

function fillRound(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  roundRect(ctx, x, y, w, h, Math.min(r, w / 2, h / 2));
  ctx.fill();
}
function strokeRound(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  lw: number,
) {
  ctx.lineWidth = lw;
  roundRect(ctx, x, y, w, h, Math.min(r, w / 2, h / 2));
  ctx.stroke();
}

function darkenHex(hex: string, amt: number): string {
  const n = parseInt(hex.replace("#", ""), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  r = clamp(Math.round(r * (1 - amt)), 0, 255);
  g = clamp(Math.round(g * (1 - amt)), 0, 255);
  b = clamp(Math.round(b * (1 - amt)), 0, 255);
  return `rgb(${r},${g},${b})`;
}
