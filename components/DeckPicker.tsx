"use client";

import { deckInfos } from "../lib/decks";

interface Props {
  enabledDeckIds: string[];
  deckPick: "active_choice" | "random";
  onDraw: (deckId: string) => void;
}

export default function DeckPicker({ enabledDeckIds, deckPick, onDraw }: Props) {
  const decks = deckInfos().filter((d) => enabledDeckIds.includes(d.id));

  if (deckPick === "random") {
    return (
      <div className="panel animate-pop w-[min(92vw,420px)] rounded-2xl p-5 text-center">
        <p className="mb-3 text-sm font-bold text-ink">Giliran kamu. Tarik kartunya yuk!</p>
        <button
          onClick={() => onDraw(enabledDeckIds[0] ?? "")}
          className="btn-pop w-full rounded-2xl bg-brand py-4 text-lg font-extrabold text-white shadow"
        >
          🎴 Ambil Kartu Acak
        </button>
      </div>
    );
  }

  return (
    <div className="panel animate-pop w-[min(94vw,560px)] rounded-2xl p-4">
      <p className="mb-3 text-center text-sm font-bold text-ink">
        Giliran kamu. Pilih deck buat ditarik:
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {decks.map((d) => (
          <button
            key={d.id}
            onClick={() => onDraw(d.id)}
            className="btn-pop flex flex-col items-start gap-1 rounded-xl p-3 text-left text-white shadow"
            style={{ background: d.color }}
          >
            <span className="text-2xl">{d.emoji}</span>
            <span className="text-sm font-extrabold leading-tight">{d.name}</span>
            <span className="text-[10px] opacity-85">{d.count} kartu</span>
          </button>
        ))}
      </div>
    </div>
  );
}
