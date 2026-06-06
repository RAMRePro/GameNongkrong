"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { generateRoomCode, normalizeRoomCode, isValidRoomCode } from "../lib/ids";
import { ALL_DECKS } from "../lib/decks";

export default function Home() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [joining, setJoining] = useState(false);
  const [creating, setCreating] = useState(false);
  const [err, setErr] = useState("");

  function createRoom() {
    setCreating(true);
    const c = generateRoomCode();
    router.push(`/room/?id=${c}`);
  }

  function joinRoom() {
    const c = normalizeRoomCode(code);
    if (!isValidRoomCode(c)) {
      setErr("Kode ruangan kurang pas. Contoh: INDOMIE-4821");
      return;
    }
    setJoining(true);
    router.push(`/room/?id=${c}`);
  }

  return (
    <main className="flex min-h-full flex-col items-center justify-center p-4">
      <div className="panel animate-pop w-full max-w-xl rounded-3xl p-7 text-center">
        <div className="mb-1 text-5xl">🛋️</div>
        <h1 className="font-pixel text-2xl text-brand sm:text-3xl">NONGKRONG</h1>
        <p className="mt-3 text-ink-soft">
          Ruangan pixel buat nongkrong bareng temen. Jalan-jalan, kumpul di meja, terus main
          kartu receh. Tanpa akun, cukup share link.
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <button
            onClick={createRoom}
            disabled={creating}
            className="btn-pop rounded-2xl bg-brand px-5 py-4 text-lg font-extrabold text-white shadow-md disabled:opacity-60"
          >
            {creating ? "Membuat..." : "Buat Ruangan 🎉"}
          </button>

          <div className="rounded-2xl border-2 border-cream-2 bg-white/50 p-3">
            <div className="flex gap-2">
              <input
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  setErr("");
                }}
                onKeyDown={(e) => e.key === "Enter" && joinRoom()}
                placeholder="KODE RUANGAN"
                className="min-w-0 flex-1 rounded-xl border-2 border-cream-2 bg-white px-3 py-2 text-sm font-bold uppercase tracking-wide text-ink outline-none focus:border-brand"
              />
              <button
                onClick={joinRoom}
                disabled={joining}
                className="btn-pop shrink-0 rounded-xl bg-plant px-4 py-2 font-bold text-white disabled:opacity-60"
              >
                Gabung
              </button>
            </div>
            {err && <p className="mt-2 text-left text-xs font-semibold text-brand-dark">{err}</p>}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs">
          <Badge>🆓 Gratis 0 rupiah</Badge>
          <Badge>🙅 Tanpa akun</Badge>
          <Badge>👥 2 sampai 8 orang</Badge>
          <Badge>💀 Deck receh</Badge>
        </div>

        <div className="mt-6 overflow-hidden rounded-2xl border-2 border-cream-2 bg-white/40 p-3">
          <p className="mb-2 text-xs font-bold text-ink-soft">
            {ALL_DECKS.length} deck siap main:
          </p>
          <div className="flex flex-wrap justify-center gap-1.5">
            {ALL_DECKS.map((d) => (
              <span
                key={d.id}
                className="rounded-full px-2.5 py-1 text-xs font-semibold text-white"
                style={{ background: d.color }}
              >
                {d.emoji} {d.name}
              </span>
            ))}
          </div>
        </div>
      </div>
      <p className="mt-4 text-center text-xs text-cream/90">
        Dibikin buat nongkrong. Gerak pakai WASD atau panah, deketin objek terus pencet E.
      </p>
    </main>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full bg-cream-2 px-3 py-1 font-semibold text-ink">{children}</span>
  );
}
