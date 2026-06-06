"use client";

import { MIN_PLAYERS } from "../lib/constants";

interface Props {
  isHost: boolean;
  ready: boolean;
  connectedCount: number;
  enabledDeckCount: number;
  totalRounds: number;
  scoringMode: "santai" | "poin";
  onToggleReady: () => void;
  onStart: () => void;
  onOpenSettings: () => void;
}

export default function LobbyPanel({
  isHost,
  ready,
  connectedCount,
  enabledDeckCount,
  totalRounds,
  scoringMode,
  onToggleReady,
  onStart,
  onOpenSettings,
}: Props) {
  const canStart = connectedCount >= MIN_PLAYERS;

  return (
    <div className="panel pointer-events-auto animate-pop w-[min(92vw,640px)] rounded-2xl px-4 py-3">
      <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-between">
        <div className="text-center sm:text-left">
          <p className="text-sm font-extrabold text-ink">
            {isHost ? "Kamu host. Atur lalu mulai!" : "Lobby. Tunggu host mulai ya."}
          </p>
          <p className="text-xs text-ink-soft">
            {connectedCount} pemain · {enabledDeckCount} deck · {totalRounds} ronde ·{" "}
            {scoringMode === "poin" ? "mode poin" : "santai"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onToggleReady}
            className={`btn-pop rounded-xl px-4 py-2 text-sm font-bold ${
              ready ? "bg-plant text-white" : "bg-cream-2 text-ink"
            }`}
          >
            {ready ? "✅ Siap" : "Klik kalau siap"}
          </button>

          {isHost && (
            <>
              <button
                onClick={onOpenSettings}
                className="btn-pop rounded-xl bg-grape px-3 py-2 text-sm font-bold text-white"
              >
                ⚙️ Atur
              </button>
              <button
                onClick={onStart}
                disabled={!canStart}
                title={canStart ? "Mulai" : `Minimal ${MIN_PLAYERS} pemain`}
                className="btn-pop rounded-xl bg-brand px-5 py-2 text-sm font-extrabold text-white disabled:opacity-50"
              >
                Mulai ▶
              </button>
            </>
          )}
        </div>
      </div>
      <p className="mt-2 text-center text-[11px] text-ink-soft">
        Gerak: WASD / panah · Interaksi: deketin objek lalu pencet E
      </p>
    </div>
  );
}
