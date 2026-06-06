"use client";

import { useState } from "react";
import AvatarSprite from "./AvatarSprite";
import {
  CHARACTER_PRESETS,
  TINT_COLORS,
  DEFAULT_SPRITE,
  DEFAULT_TINT,
} from "../lib/avatars";
import { FUNNY_NAMES, NAME_MAX } from "../lib/constants";
import type { Avatar, Facing } from "../lib/state";

interface Props {
  roomId?: string;
  initialName?: string;
  initialAvatar?: Avatar;
  submitLabel?: string;
  onEnter: (name: string, avatar: Avatar) => void;
}

const FACINGS: Facing[] = ["down", "left", "right", "up"];

export default function NameAvatarSetup({
  roomId,
  initialName,
  initialAvatar,
  submitLabel = "Masuk",
  onEnter,
}: Props) {
  const [name, setName] = useState(initialName ?? "");
  const [sprite, setSprite] = useState(initialAvatar?.sprite ?? DEFAULT_SPRITE);
  const [color, setColor] = useState(initialAvatar?.color ?? DEFAULT_TINT);
  const [facing, setFacing] = useState<Facing>("down");

  const canEnter = name.trim().length > 0;

  function randomName() {
    const n = FUNNY_NAMES[Math.floor(Math.random() * FUNNY_NAMES.length)];
    setName(n);
  }

  function submit() {
    const clean = name.trim().slice(0, NAME_MAX);
    if (!clean) return;
    onEnter(clean, { sprite, color });
  }

  return (
    <div className="panel animate-pop w-full max-w-lg rounded-3xl p-6">
      <div className="mb-1 text-center">
        <h1 className="font-pixel text-xl text-brand">NONGKRONG</h1>
        <p className="mt-2 text-sm text-ink-soft">
          {roomId ? (
            <>
              Mau gabung ke ruangan{" "}
              <span className="font-bold text-ink">{roomId}</span>. Bikin karakter dulu yuk.
            </>
          ) : (
            "Bikin karakter kamu dulu."
          )}
        </p>
      </div>

      <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        {/* preview */}
        <div className="flex flex-col items-center gap-2">
          <div
            className="grid place-items-center rounded-2xl border-2 border-cream-2 bg-wood/20 p-3"
            onClick={() =>
              setFacing(FACINGS[(FACINGS.indexOf(facing) + 1) % FACINGS.length])
            }
            title="Klik buat muter karakter"
          >
            <AvatarSprite sprite={sprite} color={color} facing={facing} scale={4} />
          </div>
          <span className="text-xs text-ink-soft">
            {CHARACTER_PRESETS.find((p) => p.id === sprite)?.label}
          </span>
        </div>

        {/* controls */}
        <div className="flex-1">
          <label className="mb-1 block text-xs font-bold text-ink-soft">Nama kamu</label>
          <div className="flex gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              maxLength={NAME_MAX}
              placeholder="cth: Si Paling Gercep"
              className="min-w-0 flex-1 rounded-xl border-2 border-cream-2 bg-white/70 px-3 py-2 text-sm text-ink outline-none focus:border-brand"
            />
            <button
              onClick={randomName}
              className="btn-pop shrink-0 rounded-xl bg-grape px-3 py-2 text-xs font-bold text-white"
              title="Nama acak receh"
            >
              🎲 Acak
            </button>
          </div>

          <label className="mb-1 mt-3 block text-xs font-bold text-ink-soft">Karakter</label>
          <div className="grid grid-cols-4 gap-2">
            {CHARACTER_PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => setSprite(p.id)}
                title={p.label}
                className={`grid place-items-center rounded-xl border-2 p-1 ${
                  sprite === p.id
                    ? "border-brand bg-brand/10"
                    : "border-cream-2 bg-white/40 hover:border-wood-dark"
                }`}
              >
                <AvatarSprite sprite={p.id} color={color} scale={2} />
              </button>
            ))}
          </div>

          <label className="mb-1 mt-3 block text-xs font-bold text-ink-soft">Warna baju</label>
          <div className="flex flex-wrap gap-2">
            {TINT_COLORS.map((c) => (
              <button
                key={c}
                onClick={() => setColor(c)}
                aria-label={`Warna ${c}`}
                style={{ background: c }}
                className={`h-7 w-7 rounded-full border-2 ${
                  color === c ? "border-ink ring-2 ring-gold" : "border-white/70"
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      <button
        onClick={submit}
        disabled={!canEnter}
        className="btn-pop mt-5 w-full rounded-xl bg-brand py-3 text-base font-extrabold text-white shadow-md disabled:cursor-not-allowed disabled:opacity-50"
      >
        {submitLabel} 🚪
      </button>
      <p className="mt-2 text-center text-[11px] text-ink-soft">
        Tanpa akun, tanpa email. Cukup nama sama karakter.
      </p>
    </div>
  );
}
