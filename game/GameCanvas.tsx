"use client";

import { useEffect, useRef } from "react";
import type { Facing, Player } from "../lib/state";
import type { InteractableKind } from "../lib/map";
import { GameEngine } from "./engine";

/** Imperative surface the room page uses to push high-frequency updates (moves,
 *  emotes) straight to the engine without triggering React re-renders. */
export type GameEngineApi = GameEngine;

interface Props {
  players: Player[];
  selfId: string;
  activeId: string | null;
  musicOn: boolean;
  onMove: (x: number, y: number, facing: Facing) => void;
  onInteract: (kind: InteractableKind) => void;
  apiRef?: React.MutableRefObject<GameEngineApi | null>;
}

export default function GameCanvas({
  players,
  selfId,
  activeId,
  musicOn,
  onMove,
  onInteract,
  apiRef,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const onMoveRef = useRef(onMove);
  const onInteractRef = useRef(onInteract);

  useEffect(() => {
    onMoveRef.current = onMove;
    onInteractRef.current = onInteract;
  }, [onMove, onInteract]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new GameEngine(canvas, {
      onMove: (x, y, f) => onMoveRef.current(x, y, f),
      onInteract: (k) => onInteractRef.current(k),
    });
    engineRef.current = engine;
    if (apiRef) apiRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
      if (apiRef) apiRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engineRef.current?.setPlayers(players, selfId, activeId);
  }, [players, selfId, activeId]);

  useEffect(() => {
    engineRef.current?.setMusicOn(musicOn);
  }, [musicOn]);

  return (
    <canvas
      ref={canvasRef}
      className="h-full w-full touch-none select-none"
      style={{ imageRendering: "pixelated" }}
      aria-label="Ruangan nongkrong"
    />
  );
}
