"use client";

import { useEffect, useRef } from "react";
import { getSpriteFrame, SPRITE_W, SPRITE_H } from "../game/sprites";
import type { Facing } from "../lib/state";

interface Props {
  sprite: string;
  color: string;
  facing?: Facing;
  scale?: number;
  className?: string;
}

/** Renders a procedural character frame to a crisp upscaled canvas. */
export default function AvatarSprite({
  sprite,
  color,
  facing = "down",
  scale = 3,
  className,
}: Props) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    cv.width = SPRITE_W * scale;
    cv.height = SPRITE_H * scale;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(getSpriteFrame(sprite, color, facing, 0), 0, 0, cv.width, cv.height);
  }, [sprite, color, facing, scale]);

  return (
    <canvas
      ref={ref}
      className={className}
      style={{ width: SPRITE_W * scale, height: SPRITE_H * scale, imageRendering: "pixelated" }}
    />
  );
}
