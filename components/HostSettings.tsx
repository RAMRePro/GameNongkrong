"use client";

import { useState } from "react";
import Modal from "./Modal";
import { deckInfos } from "../lib/decks";
import { ROUNDS_MIN, ROUNDS_MAX, MIN_PLAYERS, MAX_PLAYERS_CAP, CUSTOM_CARD_MAX } from "../lib/constants";
import type { GameSettings } from "../lib/state";

interface Props {
  settings: GameSettings;
  canStart: boolean;
  onPatch: (patch: Partial<GameSettings>) => void;
  onStart: () => void;
  onAddCustomCard: (deckId: string, text: string) => void;
  onClose: () => void;
}

export default function HostSettings({
  settings,
  canStart,
  onPatch,
  onStart,
  onAddCustomCard,
  onClose,
}: Props) {
  const decks = deckInfos();
  const [customDeck, setCustomDeck] = useState(settings.enabledDeckIds[0] ?? decks[0]?.id ?? "");
  const [customText, setCustomText] = useState("");

  function toggleDeck(id: string) {
    const on = settings.enabledDeckIds.includes(id);
    let next = on
      ? settings.enabledDeckIds.filter((d) => d !== id)
      : [...settings.enabledDeckIds, id];
    if (next.length === 0) next = [id]; // never zero decks
    onPatch({ enabledDeckIds: next });
  }

  function addCustom() {
    const t = customText.trim();
    if (!t || !customDeck) return;
    onAddCustomCard(customDeck, t);
    setCustomText("");
  }

  return (
    <Modal title="Pengaturan Host" emoji="⚙️" onClose={onClose} maxWidth="max-w-lg">
      <div className="flex flex-col gap-4">
        {/* decks */}
        <section>
          <p className="mb-1.5 text-xs font-bold text-ink">Deck yang dipakai</p>
          <div className="grid grid-cols-2 gap-1.5">
            {decks.map((d) => {
              const on = settings.enabledDeckIds.includes(d.id);
              return (
                <button
                  key={d.id}
                  onClick={() => toggleDeck(d.id)}
                  className={`flex items-center gap-1.5 rounded-xl border-2 px-2 py-1.5 text-left text-xs ${
                    on ? "border-transparent text-white" : "border-cream-2 bg-white/50 text-ink-soft"
                  }`}
                  style={on ? { background: d.color } : undefined}
                >
                  <span>{d.emoji}</span>
                  <span className="flex-1 truncate font-bold">{d.name}</span>
                  <span className="opacity-80">{on ? "✓" : ""}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* rounds */}
        <section>
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-ink">Jumlah ronde</p>
            <span className="rounded-lg bg-cream-2 px-2 py-0.5 text-xs font-extrabold text-ink">
              {settings.totalRounds}
            </span>
          </div>
          <input
            type="range"
            min={ROUNDS_MIN}
            max={ROUNDS_MAX}
            value={settings.totalRounds}
            onChange={(e) => onPatch({ totalRounds: Number(e.target.value) })}
            className="w-full accent-brand"
          />
        </section>

        {/* scoring */}
        <section>
          <p className="mb-1.5 text-xs font-bold text-ink">Mode skor</p>
          <div className="grid grid-cols-2 gap-2">
            <ModeButton
              active={settings.scoringMode === "santai"}
              onClick={() => onPatch({ scoringMode: "santai" })}
              title="Santai"
              sub="Tanpa menang, cuma seru"
            />
            <ModeButton
              active={settings.scoringMode === "poin"}
              onClick={() => onPatch({ scoringMode: "poin" })}
              title="Poin"
              sub="Voting + papan skor"
            />
          </div>
        </section>

        {/* deck pick + max players */}
        <section className="grid grid-cols-2 gap-3">
          <div>
            <p className="mb-1.5 text-xs font-bold text-ink">Ambil kartu</p>
            <div className="grid grid-cols-2 gap-1.5">
              <ModeButton
                active={settings.deckPick === "active_choice"}
                onClick={() => onPatch({ deckPick: "active_choice" })}
                title="Pilih"
                sub="pemain pilih deck"
                small
              />
              <ModeButton
                active={settings.deckPick === "random"}
                onClick={() => onPatch({ deckPick: "random" })}
                title="Acak"
                sub="deck random"
                small
              />
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-ink">Maks pemain</p>
              <span className="rounded-lg bg-cream-2 px-2 py-0.5 text-xs font-extrabold text-ink">
                {settings.maxPlayers}
              </span>
            </div>
            <input
              type="range"
              min={MIN_PLAYERS}
              max={MAX_PLAYERS_CAP}
              value={settings.maxPlayers}
              onChange={(e) => onPatch({ maxPlayers: Number(e.target.value) })}
              className="mt-1 w-full accent-brand"
            />
          </div>
        </section>

        {/* custom card */}
        <section className="rounded-xl border-2 border-cream-2 bg-white/40 p-2">
          <p className="mb-1.5 text-xs font-bold text-ink">Tambah kartu sendiri (sesi ini)</p>
          <div className="flex gap-1.5">
            <select
              value={customDeck}
              onChange={(e) => setCustomDeck(e.target.value)}
              className="rounded-lg border-2 border-cream-2 bg-white px-2 py-1.5 text-xs text-ink"
            >
              {decks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.emoji} {d.name}
                </option>
              ))}
            </select>
            <input
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addCustom()}
              maxLength={CUSTOM_CARD_MAX}
              placeholder="Tulis pertanyaan/tantangan..."
              className="min-w-0 flex-1 rounded-lg border-2 border-cream-2 bg-white px-2 py-1.5 text-xs text-ink"
            />
            <button
              onClick={addCustom}
              className="btn-pop shrink-0 rounded-lg bg-plant px-3 py-1.5 text-xs font-bold text-white"
            >
              +
            </button>
          </div>
        </section>

        <button
          onClick={() => {
            onStart();
          }}
          disabled={!canStart}
          className="btn-pop rounded-xl bg-brand py-3 text-base font-extrabold text-white disabled:opacity-50"
        >
          Mulai Sekarang ▶
        </button>
      </div>
    </Modal>
  );
}

function ModeButton({
  active,
  onClick,
  title,
  sub,
  small,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
  sub: string;
  small?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className={`rounded-xl border-2 px-2 py-1.5 text-left ${
        active ? "border-brand bg-brand/10" : "border-cream-2 bg-white/50"
      }`}
    >
      <div className={`font-extrabold text-ink ${small ? "text-xs" : "text-sm"}`}>{title}</div>
      <div className="text-[10px] text-ink-soft">{sub}</div>
    </button>
  );
}
