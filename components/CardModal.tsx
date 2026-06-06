"use client";

import type { CardInPlay, Player } from "../lib/state";
import type { Deck, CardType } from "../lib/decks";

interface Props {
  card: CardInPlay;
  deck: Deck | undefined;
  drawnBy: Player | undefined;
  isMyTurn: boolean;
  scoringMode: "santai" | "poin";
  myVote: number | undefined;
  votesCount: number;
  onReveal: () => void;
  onEndTurn: () => void;
  onVote: (value: number) => void;
}

const TYPE_LABEL: Record<CardType, string> = {
  question: "Pertanyaan",
  would_you_rather: "Lebih Pilih Mana",
  never_have_i_ever: "Pernah Gak Pernah",
  trivia: "Tebak-tebakan",
  hot_take: "Hot Take",
  this_or_that: "Pilih Satu",
  dare: "Tantangan",
};

const TYPE_HINT: Partial<Record<CardType, string>> = {
  never_have_i_ever: "Semua reaksi: pernah atau gak pernah (pakai emote!)",
  hot_take: "Ambil sikap, yang lain boleh debat.",
  dare: "Lakuin tantangannya. Yang lain boleh menilai.",
  would_you_rather: "Pilih satu, lalu jelasin alasannya.",
  this_or_that: "Pilih satu (jangan boong).",
  trivia: "Tebak dulu, baru lihat jawaban.",
};

export default function CardModal({
  card,
  deck,
  drawnBy,
  isMyTurn,
  scoringMode,
  myVote,
  votesCount,
  onReveal,
  onEndTurn,
  onVote,
}: Props) {
  const c = card.card;
  const color = deck?.color ?? "#d9603b";
  const hasOptions =
    (c.type === "would_you_rather" || c.type === "this_or_that") &&
    Array.isArray(c.options) &&
    c.options.length >= 2;

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center p-4">
      <div className="panel pointer-events-auto animate-pop w-[min(94vw,560px)] overflow-hidden rounded-3xl">
        {/* header */}
        <div className="flex items-center justify-between px-4 py-2 text-white" style={{ background: color }}>
          <span className="text-sm font-extrabold">
            {deck?.emoji} {deck?.name ?? TYPE_LABEL[c.type]}
          </span>
          <span className="rounded-full bg-black/20 px-2 py-0.5 text-[10px] font-bold">
            {TYPE_LABEL[c.type]}
          </span>
        </div>

        {/* body */}
        <div className="px-5 py-6">
          <p className="text-center text-xl font-extrabold leading-snug text-ink sm:text-2xl">
            {c.text}
          </p>

          {hasOptions && (
            <div className="mt-4 flex items-stretch justify-center gap-2">
              <Option text={c.options![0]} color={color} />
              <span className="grid place-items-center font-pixel text-xs text-ink-soft">VS</span>
              <Option text={c.options![1]} color={color} />
            </div>
          )}

          {c.type === "trivia" && (
            <div className="mt-4 text-center">
              {card.revealedAnswer ? (
                <p className="animate-pop rounded-xl bg-plant/15 px-4 py-3 text-base font-bold text-plant">
                  💡 {c.answer}
                </p>
              ) : isMyTurn ? (
                <button
                  onClick={onReveal}
                  className="btn-pop rounded-xl bg-gold px-4 py-2 text-sm font-extrabold text-ink"
                >
                  Lihat jawaban 👀
                </button>
              ) : (
                <p className="text-xs text-ink-soft">Jawaban masih disembunyikan...</p>
              )}
            </div>
          )}

          {TYPE_HINT[c.type] && (
            <p className="mt-4 text-center text-xs text-ink-soft">{TYPE_HINT[c.type]}</p>
          )}
        </div>

        {/* footer */}
        <div className="flex items-center justify-between gap-2 border-t-2 border-cream-2 bg-white/40 px-4 py-3">
          <span className="text-xs font-semibold text-ink-soft">
            {isMyTurn ? "Kamu lagi jawab 🎤" : `${drawnBy?.name ?? "Seseorang"} lagi jawab`}
          </span>

          {isMyTurn ? (
            <div className="flex items-center gap-2">
              {scoringMode === "poin" && (
                <span className="text-[11px] text-ink-soft">{votesCount} suara</span>
              )}
              <button
                onClick={onEndTurn}
                className="btn-pop rounded-xl bg-brand px-5 py-2 text-sm font-extrabold text-white"
              >
                Selesai ✓
              </button>
            </div>
          ) : scoringMode === "poin" ? (
            <div className="flex items-center gap-1">
              <span className="mr-1 text-[11px] font-semibold text-ink-soft">Nilai:</span>
              {[1, 2, 3].map((v) => (
                <button
                  key={v}
                  onClick={() => onVote(v)}
                  className={`btn-pop grid h-8 w-8 place-items-center rounded-lg text-sm ${
                    (myVote ?? 0) >= v ? "bg-gold text-ink" : "bg-cream-2 text-ink-soft"
                  }`}
                  title={`${v} bintang`}
                >
                  ⭐
                </button>
              ))}
            </div>
          ) : (
            <span className="text-[11px] text-ink-soft">Reaksi pakai emote! 👇</span>
          )}
        </div>
      </div>
    </div>
  );
}

function Option({ text, color }: { text: string; color: string }) {
  return (
    <div
      className="flex-1 rounded-2xl border-2 px-3 py-4 text-center text-sm font-bold text-ink"
      style={{ borderColor: color, background: `${color}1a` }}
    >
      {text}
    </div>
  );
}
