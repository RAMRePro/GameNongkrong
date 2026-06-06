"use client";

import { useState } from "react";
import type { ConnStatus } from "../hooks/useRoom";

interface Props {
  roomId: string;
  status: ConnStatus;
  isHost: boolean;
  canOpenSettings: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onLeave: () => void;
}

export default function TopBar({
  roomId,
  status,
  isHost,
  canOpenSettings,
  muted,
  onToggleMute,
  onOpenSettings,
  onOpenHelp,
  onLeave,
}: Props) {
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  }

  const statusColor =
    status === "online" ? "bg-plant" : status === "connecting" ? "bg-gold" : "bg-brand";
  const statusText =
    status === "online" ? "Online" : status === "connecting" ? "Menyambung..." : "Putus";

  return (
    <div className="pointer-events-auto flex items-center gap-2">
      <button
        onClick={copyLink}
        title="Salin link ruangan"
        className="btn-pop flex items-center gap-2 rounded-xl border-2 border-cream-2 bg-cream/95 px-3 py-2 shadow"
      >
        {isHost && <span className="text-xs">👑</span>}
        <span className="font-pixel text-[11px] text-brand">{roomId}</span>
        <span className="text-xs font-bold text-ink-soft">{copied ? "✓ Tersalin" : "🔗 Bagikan"}</span>
      </button>

      <div className="flex items-center gap-1 rounded-xl border-2 border-cream-2 bg-cream/95 px-2 py-2 shadow">
        <span className={`h-2.5 w-2.5 rounded-full ${statusColor}`} />
        <span className="hidden text-xs font-semibold text-ink-soft sm:inline">{statusText}</span>
      </div>

      <button
        onClick={onToggleMute}
        title={muted ? "Bunyikan" : "Senyapkan"}
        className="btn-pop grid h-9 w-9 place-items-center rounded-xl border-2 border-cream-2 bg-cream/95 shadow"
      >
        {muted ? "🔇" : "🔊"}
      </button>

      <button
        onClick={onOpenHelp}
        title="Cara main"
        className="btn-pop grid h-9 w-9 place-items-center rounded-xl border-2 border-cream-2 bg-cream/95 shadow"
      >
        ❓
      </button>

      {isHost && (
        <button
          onClick={onOpenSettings}
          disabled={!canOpenSettings}
          title="Pengaturan host"
          className="btn-pop grid h-9 w-9 place-items-center rounded-xl border-2 border-cream-2 bg-cream/95 shadow disabled:opacity-40"
        >
          ⚙️
        </button>
      )}

      <button
        onClick={onLeave}
        title="Keluar"
        className="btn-pop grid h-9 w-9 place-items-center rounded-xl border-2 border-brand/40 bg-brand/90 text-white shadow"
      >
        🚪
      </button>
    </div>
  );
}
