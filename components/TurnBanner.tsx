"use client";

import AvatarSprite from "./AvatarSprite";
import type { Player } from "../lib/state";

interface Props {
  active: Player | undefined;
  isMyTurn: boolean;
  round: number;
  totalRounds: number;
  turnNumber: number;
  totalTurns: number;
}

export default function TurnBanner({
  active,
  isMyTurn,
  round,
  totalRounds,
  turnNumber,
  totalTurns,
}: Props) {
  return (
    <div className="panel pointer-events-auto animate-slide flex items-center gap-3 rounded-2xl px-4 py-2">
      {active && (
        <div className="shrink-0">
          <AvatarSprite sprite={active.avatar.sprite} color={active.avatar.color} scale={1} />
        </div>
      )}
      <div className="leading-tight">
        <p className="text-sm font-extrabold text-ink">
          {isMyTurn ? "Giliran kamu! 🎤" : `Giliran ${active?.name ?? "..."}`}
        </p>
        <p className="text-[11px] text-ink-soft">
          Ronde {round}/{totalRounds} · giliran {turnNumber}/{totalTurns}
        </p>
      </div>
    </div>
  );
}
