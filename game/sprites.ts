// Procedural pixel-art character sprites. Drawn entirely in code (no asset files,
// no licensing). One frame = a 16x24 offscreen canvas, cached by key. Used by the
// game canvas AND the avatar picker so the look is identical everywhere.
import { getPreset, type CharacterPreset } from "../lib/avatars";
import type { Facing } from "../lib/state";

export const SPRITE_W = 16;
export const SPRITE_H = 24;
export const WALK_FRAMES = 4;

const cache = new Map<string, HTMLCanvasElement>();

function key(spriteId: string, color: string, facing: Facing, frame: number): string {
  return `${spriteId}|${color}|${facing}|${frame}`;
}

function darken(hex: string, amt: number): string {
  const n = parseInt(hex.replace("#", ""), 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  r = Math.max(0, Math.round(r * (1 - amt)));
  g = Math.max(0, Math.round(g * (1 - amt)));
  b = Math.max(0, Math.round(b * (1 - amt)));
  return `rgb(${r},${g},${b})`;
}

const PANTS = "#3A3550";
const SHOE = "#2A2A2A";
const OUTLINE = "rgba(40,30,30,0.35)";

function drawFrame(
  preset: CharacterPreset,
  color: string,
  facing: Facing,
  frame: number,
): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = SPRITE_W;
  cv.height = SPRITE_H;
  const ctx = cv.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  const px = (x: number, y: number, w: number, h: number, c: string) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };

  const skin = preset.skin;
  const skinShade = darken(preset.skin, 0.15);
  const hair = preset.hair;
  const shirt = color;
  const shirtShade = darken(color, 0.18);

  // ---- legs (walk cycle) ----
  const lLegY = 17;
  const rLegY = 17;
  let lLegH = 5;
  let rLegH = 5;
  if (frame === 1) {
    lLegH = 6;
    rLegH = 4;
  } else if (frame === 3) {
    lLegH = 4;
    rLegH = 6;
  }
  px(5, lLegY, 2, lLegH, PANTS);
  px(9, rLegY, 2, rLegH, PANTS);
  px(5, lLegY + lLegH - 1, 2, 1, SHOE);
  px(9, rLegY + rLegH - 1, 2, 1, SHOE);

  // slight body bob on the mid step
  const bob = frame === 2 ? 1 : 0;

  // ---- torso / shirt ----
  px(4, 11 + bob, 8, 6, shirt);
  px(4, 15 + bob, 8, 2, shirtShade); // shaded hem
  // arms
  px(3, 11 + bob, 1, 4, shirtShade);
  px(12, 11 + bob, 1, 4, shirtShade);
  px(3, 15 + bob, 1, 1, skin); // hands
  px(12, 15 + bob, 1, 1, skin);

  // ---- head ----
  px(5, 5 + bob, 6, 6, skin);
  px(5, 10 + bob, 6, 1, skinShade); // chin shade

  // ---- hair ----
  drawHair(px, preset.hairStyle, hair, bob, facing);

  // ---- face by facing ----
  const eyeY = 8 + bob;
  if (facing === "down") {
    px(6, eyeY, 1, 1, "#2a2320");
    px(9, eyeY, 1, 1, "#2a2320");
  } else if (facing === "left") {
    px(6, eyeY, 1, 1, "#2a2320");
    px(4, eyeY, 1, 1, skinShade); // nose hint
  } else if (facing === "right") {
    px(9, eyeY, 1, 1, "#2a2320");
    px(11, eyeY, 1, 1, skinShade);
  }
  // facing up: back of head, no eyes; cover a bit more with hair
  if (facing === "up") {
    px(5, 5 + bob, 6, 4, hair);
  }

  // ---- accessory ----
  drawAccessory(px, preset.accessory, hair, bob, facing);

  // subtle outline at the feet for grounding
  px(5, 22, 6, 1, OUTLINE);

  return cv;
}

type PxFn = (x: number, y: number, w: number, h: number, c: string) => void;

function drawHair(px: PxFn, style: CharacterPreset["hairStyle"], hair: string, bob: number, facing: Facing) {
  const top = 4 + bob;
  switch (style) {
    case "short":
      px(5, top, 6, 2, hair);
      px(4, top + 1, 1, 2, hair);
      px(11, top + 1, 1, 2, hair);
      break;
    case "bun":
      px(5, top, 6, 2, hair);
      px(7, top - 2, 2, 2, hair); // bun on top
      break;
    case "spiky":
      px(5, top, 6, 2, hair);
      px(5, top - 1, 1, 1, hair);
      px(7, top - 2, 1, 2, hair);
      px(9, top - 1, 1, 1, hair);
      break;
    case "long":
      px(5, top, 6, 2, hair);
      px(4, top + 1, 1, 9, hair); // long sides
      px(11, top + 1, 1, 9, hair);
      break;
    case "cap":
      px(4, top, 8, 2, hair); // cap dome
      px(4, top + 2, 5, 1, hair); // brim (facing-ish)
      break;
    case "bald":
      px(5, top + 1, 6, 1, hair);
      break;
    case "curly":
      px(5, top, 6, 2, hair);
      px(4, top - 1, 2, 2, hair);
      px(8, top - 1, 2, 2, hair);
      px(10, top, 1, 2, hair);
      break;
    case "mohawk":
      px(7, top - 2, 2, 4, hair);
      break;
  }
  void facing;
}

function drawAccessory(px: PxFn, acc: CharacterPreset["accessory"], hair: string, bob: number, facing: Facing) {
  const eyeY = 8 + bob;
  switch (acc) {
    case "glasses":
      if (facing !== "up") {
        px(5, eyeY, 6, 1, "#23201e");
        px(6, eyeY, 1, 1, "#bfe3ff");
        px(9, eyeY, 1, 1, "#bfe3ff");
      }
      break;
    case "headphones":
      px(4, 5 + bob, 1, 4, "#222");
      px(11, 5 + bob, 1, 4, "#222");
      px(5, 3 + bob, 6, 1, "#222");
      break;
    case "beanie":
      px(4, 3 + bob, 8, 2, darkenStr(hair));
      px(4, 5 + bob, 8, 1, "#f2e3c9");
      break;
    case "blush":
      if (facing === "down") {
        px(5, 9 + bob, 1, 1, "#ef9aa5");
        px(10, 9 + bob, 1, 1, "#ef9aa5");
      }
      break;
    case "none":
    default:
      break;
  }
}

function darkenStr(hex: string): string {
  return darken(hex, 0.2);
}

/** Get (and cache) a sprite frame canvas. Client-only (uses document). */
export function getSpriteFrame(
  spriteId: string,
  color: string,
  facing: Facing,
  frame: number,
): HTMLCanvasElement {
  const k = key(spriteId, color, facing, frame);
  const hit = cache.get(k);
  if (hit) return hit;
  const cv = drawFrame(getPreset(spriteId), color, facing, frame % WALK_FRAMES);
  cache.set(k, cv);
  return cv;
}
