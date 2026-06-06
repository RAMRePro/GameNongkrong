"use client";

import AvatarSprite from "./AvatarSprite";
import type { Player } from "../lib/state";

interface Props {
  players: Player[];
  hostId: string;
  selfId: string;
  activeId: string | null;
  showReady: boolean;
  showScores: boolean;
  isHost: boolean;
  onKick: (playerId: string) => void;
}

export default function PlayerList({
  players,
  hostId,
  selfId,
  activeId,
  showReady,
  showScores,
  isHost,
  onKick,
}: Props) {
  const sorted = [...players].sort((a, b) => a.joinedAt - b.joinedAt);

  return (
    <div className="panel pointer-events-auto w-56 rounded-2xl p-3">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-extrabold text-ink">Pemain</h3>
        <span className="rounded-full bg-cream-2 px-2 py-0.5 text-xs font-bold text-ink-soft">
          {players.filter((p) => p.connected).length}
        </span>
      </div>
      <ul className="scroll-soft flex max-h-[46vh] flex-col gap-1.5 overflow-y-auto pr-1">
        {sorted.map((p) => {
          const isActive = p.id === activeId;
          return (
            <li
              key={p.id}
              className={`flex items-center gap-2 rounded-xl px-2 py-1.5 ${
                isActive ? "bg-brand/15 ring-2 ring-brand/40" : "bg-white/50"
              } ${p.connected ? "" : "opacity-50"}`}
            >
              <div className="shrink-0">
                <AvatarSprite sprite={p.avatar.sprite} color={p.avatar.color} scale={1} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1">
                  <span className="truncate text-sm font-bold text-ink">{p.name}</span>
                  {p.id === hostId && <span title="Host">👑</span>}
                </div>
                <div className="flex items-center gap-1 text-[11px] text-ink-soft">
                  {p.id === selfId && <span className="font-bold text-brand">kamu</span>}
                  {isActive && <span className="font-bold text-brand-dark">giliran</span>}
                  {!p.connected && <span>putus...</span>}
                  {showReady && p.connected && !isActive && (
                    <span>{p.ready ? "✅ siap" : "⏳ belum"}</span>
                  )}
                </div>
              </div>
              {showScores && (
                <span className="shrink-0 rounded-lg bg-gold/40 px-2 py-0.5 text-xs font-extrabold text-ink">
                  {p.score}
                </span>
              )}
              {isHost && p.id !== selfId && (
                <button
                  onClick={() => onKick(p.id)}
                  title="Keluarkan"
                  className="btn-pop shrink-0 text-xs text-ink-soft hover:text-brand"
                >
                  ✕
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
